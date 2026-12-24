# QuizMela

Live multiplayer quiz platform (working name). Hosts build quizzes; players join on their own devices with a 6-digit PIN.

## Run it

Needs Node 20.9+ and PostgreSQL 13+.

```bash
createdb quizmela
cp .env.example .env            # then edit DATABASE_URL
npm ci
export $(grep -v '^#' .env | xargs)   # load the settings into your shell
npm run db:push                 # create the tables
npm run build
npm start                       # http://localhost:3000
```

For development use `npm run dev`. Host at `/host`, players at `/join`. On the same Wi-Fi, phones can use `http://<your computer's IP>:3000/join`.
On the dashboard, add a quiz from the **Sample library** to try a game at once.

## Environment variables

| Name | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | `postgres://quiz:quiz@localhost:5432/quizmela` | PostgreSQL connection |
| `PORT` | `3000` | Web server port |
| `TRUST_PROXY` | `0` | `1` behind a reverse proxy, to read the client IP from `X-Forwarded-For` |
| `COOKIE_SECURE` | `0` | `1` when served over HTTPS |
| `UPLOAD_DIR` | `./uploads` | Where question images are stored |
| `INTRO_MS` | `3000` | Countdown before each question |
| `ANTHROPIC_API_KEY` | empty | Turns on the AI quiz generator (usage is billed to that key) |
| `AI_MODEL` | `claude-sonnet-5-6` | Model used for AI drafts |

## Architecture

One Node process: Next.js (pages and REST API) plus Socket.IO (live play), with PostgreSQL.

| Path | Contents |
|---|---|
| `app/` | Pages and the API (`app/api/[...path]`) |
| `server/engine.ts` | Live game: phases, timers, answers, scoring, reconnects |
| `lib/scoring.ts` | Scoring rules (change them here) |
| `db/schema.sql` | Tables, indexes, constraints |

- The server owns the clock, the answer key and all scores. Correct answers are sent only at reveal.
- Events for one game run one at a time, which prevents simultaneous-answer races.
- A live game uses a frozen copy of the quiz. State is in the database, so a restart resumes the game.
- Named events (`PLAYER_JOINED`, `QUESTION_STARTED`, …) are broadcast and logged in `game_events`; screens render from a `state` snapshot.
- Roles: signed-in hosts see only their own data; players hold a per-game token and need no account.

Design tokens, components and the design review are in [DESIGN.md](DESIGN.md).

## Scoring

Correct answer: the question's points, falling to half at the deadline (speed bonus, optional).
Streak bonus (optional): +100 per consecutive correct answer after the first, up to +500.
Multiple-select and ordering are all-or-nothing. Polls score nothing.

## Deploying

Use a host that runs a long-lived Node server with WebSockets (for example Render, Railway, Fly.io or a VPS) and a managed PostgreSQL.
Serverless hosting such as Vercel cannot run the live server.

1. Set `DATABASE_URL`, `COOKIE_SECURE=1`, `TRUST_PROXY=1`.
2. Build: `npm ci && npm run build`. Release: `npm run db:push`. Start: `npm start`.
3. Give `UPLOAD_DIR` a persistent disk, or uploaded images are lost on redeploy.
4. Run **one instance**.

## Tests

```bash
createdb quizmela_test    # the tests WIPE this database (role quiz / password quiz)
npm test                  # rules, API, and full games with 100 socket players
python tests/e2e.py http://localhost:3000   # browser flow; needs Playwright and a running server
```

## Known limits

- AI generation is tested against a stubbed reply, not the real API.
- Landing-page testimonials and paid plans are labelled placeholders. There is no billing.
- Single server. Scaling out needs the Socket.IO Redis adapter, one owner per game, and shared rate limits.
- Image storage is local disk, not object storage.
- No password reset or email verification.
- No nickname profanity filter (the host can remove players).
- Participant data (nicknames, answers) is kept until deleted from the database. If children will play, decide a retention period and review privacy law first.
- Hindi/English covers the player and projector screens (buttons on the projector controls stay English); the host dashboard is English.
- Load was tested on one machine, not over real classroom Wi-Fi or on physical phones.
