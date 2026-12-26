# Krikbuzz Live — Real-Time Cricket Match Centre

An authentic, mobile-first real-time cricket match centre featuring sub-second WebSocket fan-out, lossless reconnect replay, over predictions with a live leaderboard, rate-limited & AI-moderated fan chat, non-blocking AI ball commentary, strictly grounded match Q&A, multi-match switching, team flags & boundary/victory celebrations, natural live commentary audio, and PWA offline/voice/notification capabilities.

---

## Tech Stack
- **Client**: React 18, TypeScript, Vite, Tailwind CSS (`@krikbuzz/client`)
- **Server**: Node.js 22, Express, native `ws`, TypeScript (`@krikbuzz/server`)
- **Database & Scaling**: PostgreSQL 16 (persisted balls, users, predictions, chat, summaries) + Redis 7 (sliding-window rate limits + multi-instance WebSocket Pub/Sub)
- **Auth**: Firebase Auth (`AUTH_MODE=firebase`, Email/Password + Google Sign-In) with server-side Postgres roles (`fan` / `admin`) and local JWT fallback (`AUTH_MODE=local`)
- **AI**: Google Gemini (`gemini-2.5-flash`) with deterministic fallback & anti-hallucination guardrails

---

## Setup & Running Locally

### 1. Start PostgreSQL & Redis
```bash
docker compose up -d
```

### 2. Configure Environment (`.env.example` & `client/.env.example`)
```bash
cp .env.example .env
cp client/.env.example client/.env
```
- For **local / automated testing**: leave `AUTH_MODE=local` in `.env`.
- For **Firebase Auth (Email/Password + Google)**: set `AUTH_MODE=firebase` and fill `FIREBASE_*` in `.env` plus `VITE_FIREBASE_*` in `client/.env`.
- For **Gemini AI**: add `GEMINI_API_KEY=...` in `.env` (optional—deterministic fallbacks work if unset).

### 3. Install, Migrate & Run
```bash
npm install
npm run db:migrate
```

**Development (hot-reload API + Vite):**
```bash
npm run dev
```
- Web app: `http://localhost:5173`
- API + WebSocket: `http://localhost:4000`

**Single-Link Production / Incognito Mode:**
```bash
npm run build
npm start --workspace=server
```
- Open `http://localhost:4000` in any **incognito window** — Express serves the built `client/dist` SPA, REST `/api/*`, and WebSocket `/ws` from one origin.

---

## Test Logins & Roles

`npm run db:migrate` seeds two ready-to-use accounts in PostgreSQL for `AUTH_MODE=local` (or you can sign up with any email—emails in `ADMIN_EMAILS` get `admin`):

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `password123` | Predict overs, chat, Ask Stats; `403` on `/simulate` |
| **Admin** | `admin@krikbuzz.live` | `password123` | All fan features + `POST /api/matches/:id/simulate` (`Bowl` button) |

*(If `AUTH_MODE=firebase` is enabled, sign up via the UI, Google Sign-In, or `POST /api/auth/signup`; any email listed in `ADMIN_EMAILS` is promoted to `admin`.)*

---

## Feature Status

| Area | Requirement | Status |
| :--- | :--- | :--- |
| **M1** | Auth & server-enforced roles (`fan`, `admin`) + Google Sign-In/Sign-Up | Done |
| **M2** | Sequenced deliveries, legal-ball overs, CRR, Full Scorecard, always-live `demo` simulator + `ind-aus` & `eng-sa` | Done |
| **M3** | Native `/ws?matchId=<id>&since=<seq>` `<1s` fan-out (benchmarked `max 11–16ms` across 50 clients) + zero-gap replay | Done |
| **M4** | Over bucket predictions (`0-5`, `6-10`, `11+`), locked on ball 1, no duplicates, `10`/`3` scoring, live leaderboard | Done |
| **M5** | Real-time fan chat, Redis sliding-window `5 msgs / 10s` (`429`), AI abuse moderation (`422`) | Done |
| **M6** | Non-blocking 1-line AI ball commentary; strictly Postgres-grounded "Ask the Match" with refusal guardrails | Done |
| **M7** | Mobile-first Cricbuzz-style UI, Light/Dark mode, smooth commentary transitions, skeletons, error states, ARIA live regions | Done |
| **G1** | Horizontal WS scaling across 2+ instances via Redis Pub/Sub (`4101` & `4102` verified) | Done |
| **G2** | 3-highlight AI innings summary on innings end | Done |
| **Bonus** | Push notifications for wickets (`Wickets` bell), Offline Scorecard PWA (`sw.js` + snapshot), Voice "Ask the Match" | Done |
| **Extras** | Live Match Switcher dropdown, team flags, `4`/`6` card confetti, 15s full-screen waving-flag victory celebration + music, natural Live Audio commentary toggle, collapsible full-height Cricket News sidebar (`GET /api/news`), `Fact` button (20s auto-dismiss) | Done |

---

## Required API & WebSocket Contract
- `GET /api/health` → `{ "status": "ok" }`
- `POST /api/auth/signup` `{ email, password, name }` → `{ "token": "...", "user": {...} }`
- `POST /api/auth/login` `{ email, password }` → `{ "token": "...", "user": {...} }`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>` → `{ "balls": [...] }`
- `WS /ws?matchId=<id>&since=<seq>` → replays missed balls in ascending `seq` order, then streams `{ "type": "ball", "seq": <int>, ... }`
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }`
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }`
- `POST /api/matches/:id/ask` `{ question }` → `{ "answer": "..." }`
- `POST /api/matches/:id/simulate` (Admin only)

---

## Verification & Benchmarks
```bash
npm test          # 5/5 unit tests (scoreboard, predictions, moderation, AI grounding)
npm run test:e2e  # Boots 2 live instances (:4101 & :4102), tests all contract routes,
                  # 50 concurrent WS clients (<1s), cross-instance Redis Pub/Sub, & replay
```

---

## AI Usage Log

### Runtime AI Integration (`gemini-2.5-flash`)
| Feature | Grounding & Guardrails | Fallback |
| :--- | :--- | :--- |
| **Ball Commentary** (`commentary.service.ts`) | Detached async hook triggered *after* WS ball broadcast; receives only structured ball JSON (`batsman`, `bowler`, `runs`, `extras`, `wicketType`). | Deterministic template commentary |
| **Ask the Match** (`ask.service.ts`) | Query-then-Synthesize: server aggregates Postgres `balls` into `MatchFactSheet` JSON; Gemini prompt uses `temperature: 0` and refuses missing/external data. | Deterministic fact-sheet matcher + explicit refusal |
| **Fan Chat Moderation** (`moderation.service.ts`) | Fast regex pre-filter (<1ms) + Gemini JSON toxicity classifier blocking abuse with `HTTP 422`. | Deterministic abuse pattern filter |
| **Innings Summary** (`summary.service.ts`) | Triggered on `inningsEnded`; generates 3 highlights strictly from innings totals and leaders JSON. | Deterministic 3-highlight summary |

### Development Tooling
- Built iteratively with AI coding assistance across architecture planning, modular TypeScript scaffolding, Cricbuzz-style UI refinement, audio/canvas celebrations, and automated unit/E2E verification; all generated code, migrations, and contract/load tests were verified locally against PostgreSQL and Redis.
