# Krikbuzz Live — System Architecture

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
  subgraph Clients["Web / PWA Clients"]
    UI["React + Vite + Tailwind\n(Scoreboard, Scorecard, News, Voice Ask,\nLive Audio TTS, Confetti & Victory Flag)"]
    SW["Service Worker (sw.js)\nOffline Cache + Wicket Push"]
  end

  subgraph Edge["API & Realtime Tier (Horizontally Scalable)"]
    API1["Node Instance 1 (:4000 / :4101)\nExpress SPA + REST + wsHub + Simulator"]
    API2["Node Instance 2 (:4102)\nExpress REST + wsHub"]
  end

  subgraph Infra["State & Messaging"]
    PG[("PostgreSQL 16\nusers, matches, balls,\npredictions, chat, summaries")]
    RD[("Redis 7\nPub/Sub (krikbuzz:ws:events)\n+ 5/10s Sliding Rate Limit")]
  end

  subgraph External["External Services"]
    FB["Firebase Auth\n(Email/Pass + Google)"]
    GM["Google Gemini API\n(Commentary, Moderation,\nGrounded Ask, Summary)"]
    RSS["Cricket RSS Feeds\n(ESPNcricinfo / BBC)"]
  end

  UI <-->|"HTTP /api/* & WS /ws?matchId&since"| API1
  UI <-->|"WS /ws?matchId&since"| API2
  UI --- SW
  API1 <--> PG
  API2 <--> PG
  API1 <-->|"Publish / Subscribe"| RD
  API2 <-->|"Publish / Subscribe"| RD
  API1 --- FB
  API1 --- GM
  API1 --- RSS
```

---

## 2. Data Model (PostgreSQL)

Defined in `server/src/db/schema.sql`:

- **`users`**: `id (UUID PK)`, `firebase_uid (UNIQUE)`, `email (UNIQUE)`, `name`, `password_hash`, `role ('fan' | 'admin')`, `created_at`
- **`matches`**: `id (TEXT PK)`, `title`, `team_a`, `team_b`, `team_a_short`, `team_b_short`, `overs_limit`, `status ('live' | 'innings_break' | 'completed')`, `current_innings`, `cycle`, `updated_at`
- **`balls`**: `id (BIGSERIAL PK)`, `match_id (FK)`, `seq (INT)`, `innings`, `over_num`, `ball_in_over`, `legal_ball`, `runs_off_bat`, `extras`, `extras_type`, `total_ball_runs`, `is_wicket`, `wicket_type`, `batsman`, `non_striker`, `bowler`, `commentary`, `created_at`
  - Constraint: `UNIQUE (match_id, seq)` + Index `(match_id, seq ASC)` for fast replay queries (`seq > since`).
- **`predictions`**: `id (UUID PK)`, `match_id`, `user_id`, `innings`, `over_num`, `bucket ('0-5' | '6-10' | '11+')`, `points_awarded`, `status ('pending' | 'scored')`, `created_at`
  - Constraint: `UNIQUE (match_id, user_id, innings, over_num)` prevents double predictions at DB level.
- **`chat_messages`**: `id (UUID PK)`, `match_id`, `user_id`, `user_name`, `text`, `created_at`
- **`innings_summaries`**: `id (UUID PK)`, `match_id`, `innings`, `cycle`, `highlights (JSONB)`, `UNIQUE (match_id, innings, cycle)`

---

## 3. Core Flows & Design Decisions

### A. Lossless Reconnect Replay (Zero Gaps, Zero Duplicates)
1. Client tracks `lastSeqRef` (highest `seq` processed) and opens `WS /ws?matchId=<id>&since=<lastSeq>`.
2. On the server (`wsHub.ts`):
   - Socket is registered immediately with `replaying = true` and `lastSentSeq = since`.
   - Any live ball arriving while PostgreSQL is queried is pushed into `session.buffer` instead of sent out-of-order.
   - Server fetches `WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC` and streams missed balls.
   - Server drains `session.buffer` skipping any `ball.seq <= session.lastSentSeq`, flips `replaying = false`, and emits `{ type: "replay_complete" }`.
3. Client also stores `match.cycle` in its offline snapshot; if a match resets to a new cycle while disconnected, the client detects the cycle change and resyncs from `since=0`.

### B. Atomic Ball Sequencing & Over Prediction Locking
- `recordBall()` locks the `matches` row (`SELECT ... FOR UPDATE`) inside a Postgres transaction, computes `MAX(seq) + 1`, inserts the ball, and updates innings/match status atomically.
- `submitPrediction()` checks `SELECT 1 FROM balls WHERE match_id = $1 AND innings = $2 AND over_num = $3 LIMIT 1` and returns `409 Conflict` once the first ball of that over is bowled.
- `scoreCompletedOver()` locks `pending` rows (`FOR UPDATE`) and awards `10` (exact bucket), `3` (adjacent), or `0` points atomically, then broadcasts `leaderboard_update`.

### C. Grounded AI & Non-Blocking Commentary
- **Non-blocking commentary**: `wsHub.broadcastBall()` executes immediately after DB commit (`<10ms`), while `generateBallCommentaryAsync()` runs detached and pushes a `type: "commentary"` update later.
- **Anti-hallucination Q&A**: Instead of letting an LLM generate SQL or guess stats, `buildMatchFactSheet()` computes exact batting, bowling, over, and run-rate JSON from Postgres. Gemini (`temperature: 0`) only formats answers from that JSON and refuses out-of-scope questions.

---

## 4. Key Trade-Offs & Scaling to 100,000 Fans

| Choice | Why Chosen | Trade-Off / 100k-Fan Bottleneck & Mitigation |
| :--- | :--- | :--- |
| **Native `ws` + Redis Pub/Sub** vs Socket.IO | Exact `/ws?matchId&since` contract compliance, minimal framing overhead, easy cross-instance sync. | At 100k concurrent sockets, per-socket `JSON.stringify` and OS FD limits hit single-node limits. **Mitigation**: Serialize ball payload once per match, scale WS gateway pods behind an L7 LB, and shard by `matchId`. |
| **Postgres Replay Query** (`seq > since`) | Simple, ACID-durable single source of truth. | A mass reconnect storm (e.g., 50k fans dropping during a wicket) would hit Postgres read capacity. **Mitigation**: Cache recent match balls in a Redis Sorted Set (`ZRANGEBYSCORE`) to serve short-drop replays from RAM, plus read replicas. |
| **Dual Auth (`firebase` + `local`)** | Real Firebase Auth (Email + Google) for production, deterministic JWT mode for isolated CI/contract suites. | Requires keeping `users.role` synced in Postgres for server-enforced `admin` authorization (plus client token refresh via `onIdTokenChanged`). |
| **Client-Side Derived Scoreboard & Web Audio/Canvas FX** | Zero extra HTTP round-trips per ball; instant `<16ms` UI, offline scorecard, and zero external audio/confetti asset dependencies. | Assumes browser support for HTML5 Canvas & Web Speech/Audio APIs (gracefully hidden/degraded when unsupported). |
