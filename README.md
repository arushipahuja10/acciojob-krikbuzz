# Krikbuzz Live — Real-Time Cricket Match Centre

An elite, mobile-first real-time cricket match centre featuring sub-second WebSocket fan-out, lossless reconnect replay, over predictions with a live leaderboard, rate-limited & AI-moderated fan chat, non-blocking AI ball commentary, and grounded Q&A ("Ask the Match").

---

## Stack
- **Client**: React 18, TypeScript, Vite, Tailwind CSS (`@krikbuzz/client`)
- **Server**: Node.js, Express, native `ws`, TypeScript (`@krikbuzz/server`)
- **Data & Scaling**: PostgreSQL 16 (persisted balls, users, predictions, chat, summaries) + Redis 7 (sliding-window rate limits + multi-instance WebSocket Pub/Sub)
- **Auth**: Firebase Auth (`AUTH_MODE=firebase`) with Postgres role enforcement (`fan` / `admin`) + local JWT mode (`AUTH_MODE=local`) for isolated testing
- **AI**: Google Gemini (`gemini-2.5-flash`) with deterministic guardrails & fallbacks

---

## Quick Start

1. **Start PostgreSQL & Redis**
   ```bash
   docker compose up -d
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Optional: add FIREBASE_* and GEMINI_API_KEY
   ```

3. **Install, Migrate & Run**
   ```bash
   npm install
   npm run db:migrate
   npm run dev
   ```
   - Web client: `http://localhost:5173`
   - API + WebSocket: `http://localhost:4000` (`ws://localhost:4000/ws?matchId=demo&since=0`)

---

## Verification & Benchmarks
- **Unit tests** (scoreboard math, prediction scoring, moderation, AI grounding):
  ```bash
  npm test
  ```
- **End-to-End Contract + 50-Client WS Load (<1s) + Reconnect Replay + Multi-Instance Redis G1**:
  ```bash
  npm run build
  npm run test:e2e
  ```

---

## API & WebSocket Contract
- `GET /api/health` → `{ "status": "ok" }`
- `POST /api/auth/signup` `{ email, password, name }` → `{ token, user }`
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`
- `GET /api/matches` / `GET /api/matches/:id`
- `GET /api/matches/:id/balls?since=<seq>` → `{ balls: [...] }`
- `WS /ws?matchId=<id>&since=<seq>` → replays missed balls in ascending `seq` order, then streams `{ type: "ball", seq, ... }`
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }` (5 msgs / 10s limit → `429`; AI abuse moderation → `422`)
- `POST /api/matches/:id/ask` `{ question }` → `{ answer }`
- `POST /api/matches/:id/simulate` (Admin only: `401`/`403` enforced)
