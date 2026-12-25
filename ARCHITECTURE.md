# Krikbuzz Live — System Architecture

Krikbuzz Live is a real-time T20 cricket match centre featuring live ball-by-ball simulation, next-over fan predictions, a live moderated chat room, and grounded AI commentary and Q&A.

## High-Level System Topology

```mermaid
flowchart LR
  subgraph Client["Frontend (React 19 + Vite + Tailwind v4)"]
    UI["Match Centre UI\n(Home, Live, Predict, Ranks, Chat, Ask)"]
    Hook["useBalls Hook\n(Sequence Map + Gap Replay)"]
    API["REST Client (api.js)"]
  end

  subgraph Server["Backend (Single Node.js Process — Express 5 + Socket.IO)"]
    HTTP["REST API (/api/*)"]
    WS["Socket.IO (/ws)"]
    Sim["Match Simulator Loop\n(1 ball / 3s + queue)"]
    Rules["Pure Scoring Engine\n(scoring.js)"]
    Limit["Sliding Window Limiter\n(chatLimit.js)"]
    AI["Gemini Adapter\n(ai.js — async / non-blocking)"]
  end

  subgraph External["Managed Services"]
    SB[("Supabase Postgres\n(RLS enabled, service_role only)")]
    Gem["Google Gemini API\n(commentary, moderation, Q&A, summary)"]
  end

  UI --> API --> HTTP
  UI --> Hook <--> WS
  Sim --> Rules
  Sim --> SB
  Sim --> WS
  Sim -. "fire & forget" .-> AI
  HTTP --> Limit
  HTTP --> SB
  HTTP --> AI
  AI --> Gem
  WS --> SB
```

### Core Design Principles

1. **Single-writer backend**: The React client never talks to Supabase directly. All database access passes through the Express server using the `service_role` key so Row Level Security (RLS) blocks direct public access.
2. **Pure domain logic**: Cricket rules (`applyBall`, `openOverNumber`, `bandForRuns`, `pointsForPrediction`, `matchFacts`, `buildHighlights`) live in `backend/scoring.js` with zero database or network dependencies, enabling fast deterministic testing via `node --test`.
3. **Non-blocking AI**: Live scoring is never delayed by LLM latency. Each ball is persisted and broadcast over WebSockets *before* Gemini commentary generation begins. If Gemini fails, a deterministic `fallbackCommentary` line is stored and emitted.
4. **Gap-free replay**: The browser stores deliveries in a `Map` keyed by `seq` and tracks the highest contiguous ball number. Reconnecting Socket.IO clients pass `since=<lastSeq>` so the server replays only missed deliveries after joining the room.

---

## Directory Layout

```text
krikbuzz-live/
├── ARCHITECTURE.md            # This document
├── README.md                  # Quickstart and walkthrough
├── render.yaml                # Render free-tier Blueprint for backend
├── .env.example               # Pointer to per-app .env files
├── .gitignore                 # Excludes node_modules, dist, .env, logs
├── backend/
│   ├── server.js              # Express 5 REST API, Socket.IO server, simulator queue
│   ├── scoring.js             # Pure T20 cricket rules, predictions & match facts
│   ├── scoring.test.js        # Node built-in test suite (10 unit tests)
│   ├── ai.js                  # Gemini API wrapper + local abuse filter & fallback
│   ├── chatLimit.js           # In-memory sliding window rate limiter (5 msg / 10s)
│   ├── schema.sql             # Supabase Postgres DDL + RLS + demo seed row
│   ├── package.json           # ESM Node >= 20 backend dependencies
│   └── .env.example           # Backend environment template
└── frontend/
    ├── index.html             # Document metadata, fonts, SVG favicon, manifest
    ├── vercel.json            # Security headers & immutable asset caching
    ├── vite.config.js         # Vite 7 + React + Tailwind v4 plugin config
    ├── package.json           # React 19 + Socket.IO client dependencies
    ├── .env.example           # Frontend API URL template (VITE_API_URL)
    ├── public/
    │   ├── favicon.svg        # Crisp emerald cricket ball vector favicon
    │   └── manifest.webmanifest
    └── src/
        ├── main.jsx           # React root bootstrap
        ├── index.css          # Design tokens, scoreboard styles, animations, a11y
        ├── api.js             # Fetch wrapper & localStorage session helpers
        ├── useBalls.js        # Socket.IO lifecycle + contiguous sequence Map
        ├── stats.js           # Derived scorecard, over momentum & badge helpers
        ├── ui.jsx             # ScoreHero, tables, OverMomentumChart, ConfirmDialog
        ├── screens.jsx        # Home, Live, Predict, Ranks, Chat, Ask, Login, Admin
        └── App.jsx            # App shell, navigation, skip link, live toasts
```

---

## Database Schema (Supabase Postgres)

```mermaid
erDiagram
  users {
    bigint id PK
    text name
    text email UK
    text password_hash
    text role "fan | admin"
    timestamptz created_at
  }

  matches {
    text id PK
    text team_a
    text team_b
    text status "upcoming | live | completed"
    jsonb score
    jsonb summary
  }

  balls {
    text match_id PK, FK
    int seq PK
    jsonb data
  }

  predictions {
    bigint id PK
    text match_id FK
    bigint user_id FK
    int over_number "1..20"
    text choice "0-5 | 6-10 | 11+"
    int points "nullable until settled"
    int actual_runs
    text actual_band
    timestamptz created_at
  }

  chat_messages {
    bigint id PK
    text match_id FK
    bigint user_id FK
    text username
    text message
    timestamptz created_at
  }

  ai_commentaries {
    text match_id PK, FK
    int seq PK
    text text
  }

  matches ||--o{ balls : records
  matches ||--o{ predictions : collects
  matches ||--o{ chat_messages : hosts
  matches ||--o{ ai_commentaries : annotates
  users ||--o{ predictions : submits
  users ||--o{ chat_messages : posts
```

- **Row Level Security (RLS)** is enabled on every table with no public policies.
- The backend authenticates using `SUPABASE_SERVICE_KEY` (`service_role`), keeping all reads and writes server-mediated.
- Unique constraints prevent duplicate data at the storage layer: `(match_id, seq)` on `balls` and `ai_commentaries`, and `(match_id, user_id, over_number)` on `predictions`.

---

## Ball Lifecycle & Reconnection Sequence

```mermaid
sequenceDiagram
  autonumber
  participant Admin as Admin Client
  participant API as server.js (Queue)
  participant DB as Supabase
  participant IO as Socket.IO Room
  participant Fan as Fan Browser (useBalls)
  participant Gem as Gemini API

  Admin->>API: POST /api/matches/demo/simulate
  API->>API: Enqueue bowlOnce()
  API->>DB: Load previous balls (since=0)
  API->>API: randomOutcome() + applyBall()
  API->>DB: INSERT balls (match_id, seq, data)
  API->>IO: emit("ball", ball)
  IO-->>Fan: ball (stored in seq Map)
  API->>Gem: writeCommentary(ball) [unawaited]
  API->>DB: UPDATE matches (status=live, score)
  alt Over finished or innings ended
    API->>DB: Settle predictions (10 / 3 / 0 pts)
    API->>IO: emit("over", { overNumber, runs, band })
  end
  Gem-->>API: commentary sentence (or fallback)
  API->>DB: UPSERT ai_commentaries
  API->>IO: emit("commentary", { seq, text })
  IO-->>Fan: Merge commentary by seq
```

### Reconnection Contract

1. Client connects to `/ws?matchId=demo&since=0` and fetches full history via `GET /api/matches/demo/balls?since=0`.
2. `useBalls` publishes only contiguous deliveries `1..last` with no gaps.
3. On disconnect, `socket.io.opts.query` updates `since` to `String(last)`.
4. On reconnect, the server joins the Socket.IO room *before* querying `seq > since` so no live delivery bowled during replay is lost.

---

## Prediction & Scoring Rules

- **Open window**: Only the next unstarted over is open (`0.0` → over `1`; once legal ball `1` is bowled, over `1` locks and over `2` opens).
- **Bands**: `0-5`, `6-10`, `11+` (extras count toward over total).
- **Points**: `10` for exact band, `3` for adjacent band (`0-5 ↔ 6-10 ↔ 11+`), `0` otherwise.

---

## Security Model

| Boundary | Implementation |
| --- | --- |
| Database | Supabase RLS enabled on all 6 tables; only backend holds `service_role` key |
| Authentication | `bcryptjs` (cost 10) password hashes + HS256 JWT (`7d` expiry) |
| Authorization | Admin role is re-read from `users` table on every `/simulate` call (never trusted from JWT claim alone) |
| CORS | Strict origin allow-list driven by `CLIENT_URL` env variable |
| Input validation | Express JSON limit (`20kb`), message/question length caps, band enum checks |
| Moderation | Regex abuse filter + Gemini `ALLOW`/`BLOCK` gate + 5 msg / 10s rate limiter |
| AI Grounding | Ask AI prompt injects database-sourced JSON facts inside untrusted `<question>` delimiters |
| Secrets | All keys stay strictly in `backend/.env` or host env vars (never in `frontend/` or Git) |

---

## Production Deployment Topology (Free Tier)

| Layer | Recommended Host | Root Dir | Build / Start | Notes |
| --- | --- | --- | --- | --- |
| Frontend | Vercel (or Netlify) | `frontend` | `npm run build` → `dist` | Hash routing needs zero rewrite rules; set `VITE_API_URL` |
| Backend | Render Free Web Service | `backend` | `npm install` / `node server.js` | Single instance only; auto-resumes live match on restart |
| Database | Supabase Free Tier | — | Run `backend/schema.sql` once | Project ref: `jesoaznzjnkzahinzmju` |
| AI | Google AI Studio (Gemini) | — | Free quota via `GEMINI_API_KEY` | Graceful fallback commentary when absent or rate-limited |
| Keep-Alive | GitHub Actions | — | `.github/workflows/supabase-keepalive.yml` | Pings `/api/matches` every 3 days to prevent 7-day Supabase pause |

---

## Design Trade-Offs & Known Limitations

| Decision | Benefit | Trade-Off / Future Improvement |
| --- | --- | --- |
| **In-process simulator (`loops` Map) on 1 Node instance** | Zero extra infrastructure (no Redis/BullMQ), dead-simple atomic sequencing via per-match Promise queue | Cannot horizontally scale past 1 backend instance; Render free tier sleeps after ~15 min idle (auto-resumes live match on wake via `resumeDemo()`) |
| **Snapshot score stored inside each `balls.data` JSONB** | Client reads `balls.at(-1).score` directly — zero drift between server and UI, instant replay | Larger row payload compared to normalized deltas; acceptable for a 120-ball T20 innings |
| **Unawaited Gemini commentary after `emit('ball')`** | Slow or failing LLM responses never stall the 3-second ball loop; deterministic fallback guarantees feed continuity | Commentary arrives ~1s after the score pill updates |
| **Service-role backend-only DB access (RLS enabled, no public policies)** | Simplest security boundary; browser never sees Supabase keys or writes directly | Every read/write incurs one extra hop through Express |
| **In-memory chat rate limiter (`chatTimes` Map)** | Zero external dependencies and deterministic unit tests (`chatLimit.js`) | Resets on server restart and assumes a single Node process (would move to Redis in multi-node scale) |
| **Hash routing (`#Live`, `#Predict`)** | Zero SPA rewrite rules needed on static hosts | Slightly less clean URLs than History API routing |
| **Scope limits** | Keeps domain rules pure, testable, and auditable | Single T20 innings only, fixed squad, no run-outs, and no extra runs taken on wides/no-balls |
