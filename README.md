# Krikbuzz Live

A real-time T20 cricket match centre built with **React 19, Vite, Tailwind CSS v4, Express 5, Socket.IO, Supabase Postgres, and Google Gemini AI**.

Fans watch a simulated T20 innings ball by ball (**Mumbai Mavericks** vs **Delhi Dynamos**, match id `demo`), predict the next over, climb the leaderboard, chat in a moderated room, and ask grounded AI questions backed by the stored score.

## Live Demo

- **Web App (Vercel):** https://krikbuzz-azure.vercel.app
- **API Health (Render):** https://krikbuzz-cz5r.onrender.com/api/health
- **System Architecture:** [ARCHITECTURE.md](./ARCHITECTURE.md)

### Trying the App (Reviewers & Recruiters)

1. Open the live app above — the first load may take ~30 seconds if the free Render backend is waking from sleep.
2. Browse the live/completed scoreboard, over momentum chart, ball-by-ball commentary, and leaderboard with no sign-in required.
3. Sign up with any fan account to try **Next-Over Predictions**, **Moderated Fan Chat**, and **Ask Match AI**.
4. *(Note: Admin controls to start or restart the demo simulator are intentionally restricted and not shared publicly. To run your own admin instance, follow the setup steps below and update `role = 'admin'` in Supabase. Demo admin credentials can be shared privately upon request.)*

## What you need

- Node.js 20 or newer
- A free [Supabase](https://supabase.com) project
- A [Gemini API key](https://aistudio.google.com/apikey) for commentary, chat moderation, questions, and the innings summary

## Add Supabase

The React app never talks to Supabase directly. The Node API does, using the service role key. Do this once:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the SQL editor and run the whole file `backend/schema.sql`. That creates `users`, `matches`, `balls`, `predictions`, `chat_messages`, and `ai_commentaries`, then inserts the demo match.
3. Go to Project Settings → API.
   - Copy the Project URL into `SUPABASE_URL`.
   - Copy the `service_role` secret into `SUPABASE_SERVICE_KEY`. Do not use the anon key, and do not put this key in the frontend.
4. Save those two values in `backend/.env` (copy from `backend/.env.example` if you have not already).
5. Restart the API with `npm start` inside `backend`.

When it works, http://localhost:4000/api/matches returns the Mumbai Mavericks match instead of an error. Sign up in the app, then make yourself an admin:

```sql
update users set role = 'admin' where email = 'you@example.com';
```

Refresh the site and press **Start demo** on Home.

## Run it locally

1. In the Supabase SQL editor, paste and run `backend/schema.sql`.
2. In Supabase, open Project Settings → API. Copy the project URL and the **service role** key. The anon key will not work, because the tables have Row Level Security and no public policies.
3. Backend:

```bash
cd backend
copy .env.example .env
```

Fill in `.env`:

```
PORT=4000
CLIENT_URL=http://localhost:5173
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
JWT_SECRET=a-long-random-string
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Then:

```bash
npm install
npm test
npm start
```

4. Frontend, in a second terminal:

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

5. Sign up. Then, in the Supabase SQL editor:

```sql
update users set role = 'admin' where email = 'you@example.com';
```

Refresh the site. The token still says who you are, and the server reads the new role from the database, so the Admin controls appear on Home. Press **Start demo**. A ball is bowled every 3 seconds.

To play the innings again, press **Restart demo**. That clears balls, predictions, chat, and commentary for this match. Accounts stay.

## Deploy

Use one backend instance. The simulator lives in that process. Two servers would bowl two matches at once.

**Backend (Render or any Node host)**

- Root directory: `backend`
- Build: `npm install`
- Start: `node server.js`
- Add the same variables as `backend/.env`. Set `CLIENT_URL` to the frontend address, for example `https://your-app.vercel.app`.
- If the host sleeps, the balls stop. On the next boot the server resumes a match whose status is `live`.

**Frontend (Vercel or Netlify)**

- Root directory: `frontend`
- Build: `npm run build`
- Output: `dist`
- Environment variable: `VITE_API_URL=https://your-api.onrender.com`

Vite reads `VITE_API_URL` at build time. Change it, then build again. The pages use hash links (`#Live`, `#Predict`), so the host does not need extra redirect rules.

After the first deploy, confirm `CLIENT_URL` on the API matches the real frontend origin, including `https`.

## API

| Method | Path | Who | Body | Success |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | anyone | | `{ "status": "ok" }` |
| POST | `/api/auth/signup` | anyone | `{ name, email, password }` | `201 { token, user }` |
| POST | `/api/auth/login` | anyone | `{ email, password }` | `{ token, user }` |
| GET | `/api/auth/me` | logged in | | `{ user }` |
| GET | `/api/matches` | anyone | | `[ match ]` |
| GET | `/api/matches/:id` | anyone | | match, including `summary` |
| GET | `/api/matches/:id/balls?since=12` | anyone | | balls with `seq` greater than 12 |
| POST | `/api/matches/:id/predictions` | logged in | `{ "choice": "0-5" }` | `201` the saved pick. Choices are `0-5`, `6-10`, `11+` |
| GET | `/api/matches/:id/predictions` | anyone | | `{ openOver, mine }` |
| GET | `/api/matches/:id/leaderboard` | anyone | | `[{ rank, name, points, correct }]` |
| GET | `/api/matches/:id/chat` | anyone | | latest 100 messages |
| POST | `/api/matches/:id/chat` | logged in | `{ message }` | `201` the saved message |
| POST | `/api/matches/:id/ask` | logged in | `{ question }` | `{ answer }` |
| POST | `/api/matches/:id/simulate` | admin | `{}` or `{ "restart": true }` | `{ status: "started" }`, `already running`, or `restarted` |

Send the token as `Authorization: Bearer <token>`.

The live socket is Socket.IO on path `/ws`, with query `matchId` and `since`:

`ws://localhost:4000/ws?matchId=demo&since=0`

Server events: `ball`, `commentary`, `chat`, `over`, `summary`, `reset`.

A ball looks like this:

```json
{
  "seq": 4,
  "outcome": "4",
  "runs": 4,
  "over": "0.4",
  "overNumber": 1,
  "bowler": "Kiran Malhotra",
  "batsman": "Arjun Mehta",
  "commentary": "Arjun Mehta hits a four. Score 4/0 after 0.4 overs.",
  "score": { "runs": 4, "wickets": 0, "legal": 4, "overs": "0.4", "runRate": 6 }
}
```

`outcome` is `0`, `1`, `2`, `3`, `4`, `6`, `W`, `wd`, or `nb`.

## How a ball is born

1. An admin calls `POST /api/matches/demo/simulate`.
2. The server bowls one ball, waits 3 seconds, and repeats.
3. `applyBall` in `backend/scoring.js` turns the old score plus one outcome into the new score. It is a plain function, which is why the tests do not need a database.
4. The ball is saved first. The primary key `(match_id, seq)` makes a duplicate sequence impossible.
5. Socket.IO emits `ball` to everyone in the match room.
6. Gemini then writes one commentary line. That call is not awaited, so a slow AI response cannot delay the next score.

Wides and no-balls add one run and do not count as a legal ball. A wicket brings in the next batter. An odd number of runs changes the strike. So does the end of an over. The innings ends at 10 wickets or 20 overs.

Each ball stores the whole score after that ball. The screen reads the latest ball. It does not add the score up again.

## Reconnection

The browser keeps balls in a `Map` keyed by `seq`. It only draws balls `1, 2, 3...` with no gap, and it remembers the last gap-free number.

- A dropped socket reconnects with `since` set to that number. The server joins the room first, then sends the missed balls from the database, then live balls continue.
- The same `seq` cannot be drawn twice.
- A full page refresh loads every ball from the start, because the scoreboard needs the whole innings. The saved sequence is what a reconnect uses.

## Predictions

The open over is the one that has not started. Over 1 is open at 0.0. After the first legal ball, over 1 is locked and over 2 is open.

One row per user per over. The unique key `(match_id, user_id, over_number)` enforces that.

When the over finishes, or the innings ends during it, the server totals every run in that over, including extras:

- exact band: 10 points
- neighbouring band: 3 points
- two bands away: 0

`0-5` is next to `6-10`. `6-10` is next to both. `11+` is next to `6-10`.

## Chat and questions

Chat is one room for the match. A user can send 5 messages in 10 seconds. Gemini replies ALLOW or BLOCK. A short local word list still blocks obvious abuse if the model is unavailable. A blocked message is not saved.

Ask AI loads the match facts from the database first: score, batters, bowlers, overs, and the last six balls. The model is told to use only that JSON. If the fact is missing, it is instructed to say the information is not available.

At the end of the innings the server builds three highlights from the balls, asks Gemini for two sentences, and stores both on the match.

## Tests

```bash
cd backend
npm test
```

The tests cover extras, strike rotation, the end of an innings, prediction bands and points, highlights, and the chat limit. They do not call Supabase or Gemini.

## A 20-minute walkthrough

**1. Show the product (2 min).** Home is the match centre: score, this over, recent balls. Live is the batting and bowling card plus the ball list. Predict, Ranks, Chat, and Ask are the fan features. The green bar is the only strong colour. Layout is a column on a phone and two columns on a desktop.

**2. Show the folders (2 min).** `frontend` is React and Vite. `backend` is Express. `schema.sql` is the database. There is no shared framework and no TypeScript. `scoring.js` is the cricket rules. `server.js` is HTTP, sockets, and the simulator. `ai.js` is Gemini.

**3. Follow one ball (4 min).** Start the demo. In `bowlOnce`, point at: random outcome, `applyBall`, insert, `emit('ball')`, then `commentate` without `await`. Refresh `balls` in Supabase and show `seq` increasing. Explain that the score on screen is `balls.at(-1).score`.

**4. Break the connection (3 min).** In the browser devtools, set the network to offline for a few seconds, then back online. The status line shows the last ball number. The server replays `seq > since`. The `Map` ignores a ball it already has.

**5. Score a prediction (3 min).** Before an over starts, pick a band. Bowl until the over ends. Show the `predictions` row change from empty `points` to 10 or 3, and the leaderboard update from the `over` socket event.

**6. Show the AI boundary (3 min).** Ask "what is the score?" and then ask for a player who is not in the squad. The first answer uses the stored total. The second should say the information is not available. Mention that commentary is generated after the broadcast.

**7. Close on deploy and limits (3 min).** One Node process, service role key only on the server, passwords hashed with bcrypt, JWT for identity, role read from `users`. Limits worth saying out loud: one innings, no runs taken on a wide, no run-outs, and a fixed squad.

## Feature Status

| Feature | Status | Notes |
| --- | --- | --- |
| Live T20 Scoreboard (`Home`, `Live`) | Working | Real-time Socket.IO `/ws` updates with projected score (during live play), over momentum chart, batting & bowling scorecards |
| Gap-Free Reconnection & Replay | Working | `Map`-based sequence ordering with `since=<lastSeq>` catch-up on reconnect |
| Admin Match Simulator (`Start` / `Restart`) | Working | Role checked against Supabase `users` table on every call; accessible native `<dialog>` confirmation |
| Next-Over Predictions & Leaderboard | Working | Open-over lock, unique `(match_id, user_id, over_number)`, 10/3/0 scoring settled on over completion |
| Moderated Fan Chat | Working | 5 messages / 10s rate limit + regex filter + Gemini `ALLOW`/`BLOCK` moderation |
| Grounded Ask Match AI | Working | Database-sourced JSON facts passed inside untrusted `<question>` tags; refuses missing facts |
| AI Ball Commentary & Innings Summary | Working | Non-blocking Gemini calls with deterministic fallback commentary |
| Auth (Sign up / Login / Me) | Working | `bcryptjs` password hashing + HS256 JWT (`7d` expiry) |
| Mobile Responsive UI, Favicon & Footer | Working | Responsive down to `320px`, SVG favicon, manifest, dark-emerald responsive footer |
| Keep-Alive Automation | Working | GitHub Actions pings `/api/matches` every 3 days to prevent Supabase free-tier pausing |

## Test Logins

- **Fan account:** Any reviewer can click **Sign in → Need an account? Sign up** to create a fresh fan account instantly and test Predictions, Chat, and Ask AI.
- **Admin account:** Admin credentials are intentionally not committed to this public repository for security. To test admin controls in your own instance, sign up and run:

  ```sql
  update users set role = 'admin' where email = 'you@example.com';
  ```

  *(Dedicated demo admin access can be provided privately during review if needed.)*

## AI Usage Log

| Area | How AI Was Used |
| --- | --- |
| **Runtime app AI (Gemini `gemini-3.5-flash-lite`)** | Live single-line ball commentary (async, non-blocking with deterministic fallback), family-friendly chat moderation (`ALLOW`/`BLOCK` with local regex fallback), grounded match Q&A from database JSON facts, and 2-sentence innings summary. |
| **Development assistance** | Used AI coding assistance for UI polish (responsive scoreboard layout, accessible `<dialog>`, mobile footer, favicon), updating the deprecated `gemini-2.5-flash` model to `gemini-3.5-flash-lite`, diagnosing a `VITE_API_URL`/`CLIENT_URL` trailing-slash CORS/404 issue in deployment, and drafting `ARCHITECTURE.md` and the Supabase keep-alive GitHub Action. All cricket rules, API contracts, and deployed flows were tested locally (`node --test` + Vite build) and verified live on Vercel/Render/Supabase. |

## If something breaks

- `Supabase is not configured`: the service role URL and key are missing or the API was not restarted after editing `.env`.
- Every match route returns 500: `schema.sql` has not been run.
- Admin controls are missing: the SQL role update has not been run, or the page was not refreshed.
- Chat returns 503: Gemini rejected the moderation call. Check `GEMINI_API_KEY` and `GEMINI_MODEL`.
- The site loads but scores do not move: the frontend was built with the wrong `VITE_API_URL`, or `CLIENT_URL` on the API does not match the site origin.
- CORS error in the browser console: `CLIENT_URL` must be the exact frontend origin, with no trailing slash.
