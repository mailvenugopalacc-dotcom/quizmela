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
The QR code on the lobby screen points at whatever address the host page was opened with, so open it by that IP or your domain, not `localhost`.
If you are upgrading an existing copy, back up the database, then run `npm run db:push` again. It only adds tables and columns.
On the dashboard, add a quiz from the **Sample library** to try a game at once.

## Environment variables

| Name | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | `postgres://quiz:quiz@localhost:5432/quizmela` | PostgreSQL connection |
| `PORT` | `3000` | Web server port |
| `TRUST_PROXY` | `0` | `1` behind a reverse proxy, to read the client IP from `X-Forwarded-For` |
| `COOKIE_SECURE` | `0` | `1` when served over HTTPS |
| `UPLOAD_DIR` | `./uploads` | Where uploaded images and videos are stored when `S3_BUCKET` is empty |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` | empty | Store media in an S3-compatible bucket (AWS S3, Cloudflare R2, Supabase Storage, MinIO). Set `S3_ENDPOINT` for non-AWS services |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | empty | Keys for the bucket |
| `INTRO_MS` | `3000` | Countdown before each question |
| `JOIN_LIMIT` | `1200` | Joins allowed per minute from one network address (a whole hall can share one) |
| `GAME_TTL_MINUTES` | `120` | Idle time after which an abandoned game is closed and its PIN freed |
| `LOG_LEVEL` | empty | `silent` turns off the JSON logs |
| `AI_PROVIDER` | `anthropic` | `anthropic`, `openai` (or compatible) or `gemini` |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY` | empty | The key for that provider turns on the AI generator (billed to the key) |
| `ANTHROPIC_BASE_URL`, `OPENAI_BASE_URL`, `GEMINI_BASE_URL` | provider's own | For compatible services or a proxy |
| `AI_MODEL` | `claude-sonnet-5-6` for anthropic | Required for `openai` and `gemini` |
| `AI_CHECK_PROVIDER`, `AI_CHECK_MODEL` | same as above | Model for the second, blind check |
| `AI_PRICE_INPUT`, `AI_PRICE_OUTPUT` | empty | Price per million tokens; without them only tokens are shown |
| `AI_DAILY_TOKENS` | `2000000` | Token limit per host over 24 hours |
| `RETENTION_DAYS` | empty (keep) | Replace guest nicknames in games older than this with numbers |
| `AI_TIMEOUT_MS`, `AI_WORKERS` | `180000`, `2` | Request timeout and jobs run at once |

## Architecture

One Node process: Next.js (pages and REST API) plus Socket.IO (live play), with PostgreSQL.

| Path | Contents |
|---|---|
| `app/` | Pages and the API (`app/api/[...path]`) |
| `server/engine.ts` | Live game: phases, timers, answers, scoring, reconnects |
| `lib/scoring.ts`, `lib/rules.ts` | Scoring, game modes, special rounds |
| `lib/progress.ts`, `lib/achievements.ts`, `lib/cosmetics.ts` | XP, levels, achievements, unlocks |
| `lib/tournaments.ts`, `lib/brackets.ts` | Tournaments and brackets |
| `lib/leaderboards.ts` | Leaderboards |
| `db/schema.sql` | Tables, indexes, constraints |

- The server owns the clock, the answer key and all scores. Correct answers are sent only at reveal.
- Commands and answers for one game run one at a time, which prevents simultaneous-answer races.
- A live game uses a frozen copy of the quiz. State is in the database, so a restart resumes the game.
- Screens render from a `state` snapshot sent per role; named events are sent alongside it and logged in `game_events`.
- Roles: signed-in hosts see only their own data; players hold a per-game token and need no account (one is optional, for XP and history).

Design tokens, components and the design review are in [DESIGN.md](DESIGN.md).

## Live game

**States** (`lib/lifecycle.ts`): CREATED → WAITING_FOR_PLAYERS → READY → IN_PROGRESS (countdown, leaderboard) ↔ QUESTION_ACTIVE → QUESTION_COMPLETED → FINISHED. PAUSED holds a running game; CANCELLED ends a lobby. The server rejects a command that doesn't fit the state, and ignores one sent from a screen that is already out of date (a double click).

**Events** carry `{ eventId, type, sessionId, at, correlationId }` plus their data:

| Sent to | Events |
|---|---|
| Everyone in the game | `PLAYER_LIST_UPDATED`, `GAME_READY`, `GAME_STARTED`, `GAME_PAUSED`, `GAME_RESUMED`, `GAME_FINISHED`, `GAME_CANCELLED`, `QUESTION_STARTED`, `QUESTION_TIMER_UPDATED`, `ANSWER_EVALUATED`, `QUESTION_ENDED`, `ANSWER_DISTRIBUTION_UPDATED`, `LEADERBOARD_UPDATED`, `FINAL_RESULTS`, `TYPED_ANSWER_APPROVED` |
| Host only | `PLAYER_JOINED`, `PLAYER_LEFT`, `PLAYER_RECONNECTED`, `ANSWER_SUBMITTED` |
| The player concerned | `ANSWER_ACCEPTED`, `ANSWER_REJECTED`, `PLAYER_SCORE_UPDATED` |

**Timers:** the server sets the deadline and times each answer on arrival. Devices estimate the server clock and count down to that deadline, so a wrong phone clock doesn't matter.

**Host controls:** start, pause, resume, end question (reveals the answer and the spread of answers together), leaderboard/next, skip question (no points, left out of accuracy), end game, cancel (lobby). *Play again* creates a new game with a new PIN.

**Reconnecting:** a player's device keeps a secret token; a refresh, dropped network or server restart returns them to the same seat, and a closed tab offers **Rejoin**. The newest device wins. If the host drops, the current question still ends on time.

## Quiz studio

- **Question types:** multiple choice, true/false, multiple select, type the answer, poll (anonymous or identified), puzzle/ordering, image choice, video. Up to 100 questions a quiz.
- **Saving:** autosave after a short pause, plus Save draft and Publish. Drafts may be incomplete. A published quiz is only overwritten by content that is still playable; other edits are kept in the browser and offered back on the next visit.
- **Editing a published quiz** updates it for the next game. A game already running keeps its own copy. History keeps the last 30 versions, including each publish.
- **Visibility:** *Public* and published means other signed-in hosts on this server can copy the quiz. Their copy is independent.
- **Question bank:** quizzes take a copy of a bank question, so editing the bank never changes a quiz.
- **Media:** PNG, JPG, GIF, WebP up to 5 MB; MP4, WebM up to 50 MB. A file in use can't be deleted. Cropping saves a new copy (a cropped GIF loses its animation). Media links are unguessable but anyone who has a link can open it, so players can load it without an account.
- **Text:** `**bold**`, `*italic*`, lines starting `- ` or `1. ` for lists, `$x^2$` for maths. Any Unicode script.

## Import and export

Export gives a JSON file of one quiz. Importing it creates a new private draft. Media stays as links to the server it came from.

CSV (download the template from the Import dialog; save as **CSV UTF-8**). One question per row, up to 100 rows:

| Column | Meaning |
|---|---|
| `type` | `multiple`, `truefalse`, `multiselect`, `type`, `poll`, `order` (image and video questions need the studio) |
| `question` | Question text |
| `option1` … `option8` | Answers. For `type`, every option is accepted. For `order`, list them in the right order |
| `correct` | Option numbers: `2`, or `1;3` for multiple select. Empty for `type`, `poll`, `order` |
| `time`, `points`, `explanation`, `difficulty` | Optional |

Errors name the row and the reason, and nothing is imported until the file is clean.

## AI quiz generator

At `/host/ai-generator`: add documents (PDF, DOCX, PPTX, TXT, CSV), pasted text, a public web page, a topic or one of your quizzes; choose options; generate; review; publish.

It needs these system programs for PDF files (Debian/Ubuntu): `apt install poppler-utils tesseract-ocr tesseract-ocr-hin tesseract-ocr-kan tesseract-ocr-tel tesseract-ocr-tam tesseract-ocr-mal`. The language packs are only for reading scanned pages in those languages.

- Questions come only from the material you select. A quoted line and page or slide reference are kept, and the quote is checked against the text. Topic-only questions are always marked for review, because there is nothing to check them against.
- A second request answers each question without seeing the marked answer. Disagreement flags it. Passing is not a guarantee: a person must approve each question, and only approved ones are saved. Nothing is published automatically.
- Work runs as background jobs stored in PostgreSQL, so it survives a restart and a retry does not pay again for finished parts.
- Matching questions are ordering questions with a prompt beside each position.
- Web pages: public addresses only; local and private networks are refused, redirects are rechecked, `robots.txt` is respected, pages are limited to 2 MB and scripts are dropped.
- Limits: 25 MB per file, 8 sources per quiz, 500 PDF pages (OCR for 100), 100 questions per draft. Text in pictures on normal pages is not read, and tables and columns in unusual layouts can come out in the wrong order: check the preview.

## Analytics and reports

Hosts open **Analytics** in the navigation. Every figure comes from the answers saved by finished games; a game in progress only shows in the host's live panel (the pulse button on the game screen).

- A finished game is turned into one row per player per question (`analytics_responses`) the first time analytics is opened after it. Players removed by the host, eliminated players, skipped questions and questions asked before a late joiner arrived are left out.
- Accuracy counts an unanswered question as wrong. Polls are never graded.
- A question is judged easy/medium/hard after 10 attempts. A topic is judged after 10 answers, 3 different questions and 2 games. Set a question's category as `Topic > Subtopic` to split topics; without one, the AI topic or the quiz category is used.
- Guests are matched across games by nickname, signed-in players by account. Editing a question's wording starts new statistics for it.
- **Reports:** quiz, participant, class, question, tournament and monthly. Excel and CSV download directly. For PDF, open the report and use the browser's "Save as PDF" (this keeps Indian scripts shaped correctly).
- **Ask:** needs the AI settings below. Player names are replaced with "Player 1", "Player 2"… before sending; question wording and quiz titles are sent. Numbers in a reply that are not in the data are flagged, but check answers before acting on them.
- **Classes** are your own lists. Assigning a quiz only tracks who has played it.
- Organisation creators see totals on their profile page, without names, once three members have played.
- `RETENTION_DAYS` (optional) replaces guest nicknames in games older than that with numbers. Class lists you typed are not changed.

Timing on a 2-core machine with 200 games of 100 players (200,000 answers): about 9 s to prepare the rows once, then 0.1–0.6 s per view (`tests/volume.ts`).

## Scoring

Correct answer: the question's points, falling to half at the deadline (speed bonus, optional).
Streak bonus (optional): +100 per consecutive correct answer after the first, up to +500.
Multiple-select can give partial credit (per question: none, share of correct picks, or minus wrong picks); partial answers get no streak bonus. Ordering is all-or-nothing. Polls score nothing.
For typed answers with manual review on, the host can accept an answer during the reveal and the points are added then.

**Modes** (chosen under *Game options*, saveable as presets): *Classic*, *Accuracy* (no speed bonus), *Streak*, *Survival* (a wrong or missing answer costs a life) and *High stakes* (bet points before answering). Optional difficulty multipliers, round bonuses and special rounds: double points, lightning, sudden death, mystery multiplier, bonus challenge, comeback and last player standing. The rules are copied into the game when it is created.

Ties on score go to whoever has more correct answers, then less total time on them; if still level, they share the rank.

## Teams

Turn teams on in *Game options*: 2 to 8 teams, assigned automatically or by choice, with captains. The team score is the average of its members (default, fair for uneven teams) or the sum, plus an optional bonus when every member is right. Team leaderboards are visible only for games you hosted or played in.

## Player accounts, XP and rewards

Sign in at `/profile`. Guests can still play; only signed-in players keep history. One account has one seat per game, and hosts earn nothing from their own games. XP (answer at least one question): 50 per game, 10 per right answer, 100 for a win or 50 for a top-three finish (needs 2 or more players), up to 5,000 a day from ordinary games. Tournament match wins give 75 and the title 500, when results are published. Achievements pay their own XP. Level *n* starts at 125·n·(n−1) XP. Avatars, frames and themes unlock by level or achievement and never affect scores.

## Tournaments

Create one at `/host/tournaments` and share its `/t/<code>` link. Formats: single elimination, double elimination, round robin and league; individuals or teams. Each match is one live game, and only its competitors can join it, from the device they registered on or their account. The organizer cannot compete.

- Knockout ties go to score, then correct answers, then time, then the higher seed (survival: whoever lasted longest first).
- A result can be corrected with a written reason, unless a later match that depends on it has been played.
- *Publish* makes results final and awards tournament XP. Every organizer action is in an audit log that the database will not let anyone edit.

## Leaderboards and privacy

`/leaderboards` shows global, friends (by friend code, both sides), organisation (by join code) and team rankings, by period (server time, UTC) and category. Players appear on the global board only if they opt in on their profile.

## Load test

```bash
JOIN_LIMIT=100000 npm start                        # in one terminal
npm run load -- http://localhost:3000 500 3        # address, players, questions, simultaneous games
```

It creates a throwaway host account and quiz in that database, has every player answer at the same instant, and prints latencies.
Measured with server, database and simulated players all on one 2-core machine, with no real network in between (milliseconds, 95th percentile):

| Players | Join | Answer acknowledged | Question delivered | Leaderboard | Failed |
|---|---|---|---|---|---|
| 100 | 283 | 109 | 12 | 16 | 0 |
| 500 | 1037 | 301 | 20 | 47 | 0 |
| 1000 | 2321 | 575 | 36 | 65 | 0 |
| 3 games × 100 | 671 | 144 | 18 | 24 | 0 |

The 500 and 1,000 rows are the middle of three runs; runs differed by up to 1.5×. The join figure is for everyone joining in the same instant.

## Scaling beyond one server

One instance handled 1,000 players in the test above, so there is no Redis. A second instance would need: the Socket.IO Redis adapter, every connection for one game routed to the same instance (the engine holds live game state in memory), and shared rate limits.

## Deploying

Use a host that runs a long-lived Node server with WebSockets (for example Render, Railway, Fly.io or a VPS) and a managed PostgreSQL.
Serverless hosting such as Vercel cannot run the live server.

1. Set `DATABASE_URL`, `COOKIE_SECURE=1`, `TRUST_PROXY=1`.
2. Build: `npm ci && npm run build`. Release: `npm run db:push`. Start: `npm start`.
3. Set `S3_BUCKET` (keep the bucket private), or give `UPLOAD_DIR` a persistent disk. Otherwise uploads are lost on redeploy.
4. Run **one instance**.

## Tests

`tests/analytics.test.ts` checks the figures against a dataset worked out by hand; `tests/phase7_e2e.py` walks the analytics screens in a browser.

```bash
createdb quizmela_test    # the tests WIPE this database (role quiz / password quiz)
npm test                  # rules, API, studio features, lifecycle and full games with up to 100 socket players
                          # the S3 test needs: pip install 'moto[server]' boto3
python tests/e2e.py http://localhost:3000   # browser flow; needs Playwright and a running server with no AI key
npm run build && python tests/multiplayer_e2e.py   # one host, five browsers, server restart; also needs opencv-python
npm run db:push && npm run build && python tests/phase5_e2e.py   # accounts, teams and a whole tournament
npm run db:push && npm run build && python tests/phase6_e2e.py   # documents to a live game, against a stand-in model
```

## Known limits

- AI generation is tested against a stand-in model for all three providers, never a real one. Real question quality, timing and cost are unknown until you run it with your own key.
- Reading real websites was not tested end to end here (the build machine cannot reach them); the blocking rules are tested.
- Landing-page testimonials and paid plans are labelled placeholders. There is no billing.
- Teams, tournaments and XP are tested with scripted players and a few browsers, not a real class.
- Guest names and avatars are not tied to a person, so anyone can play twice from two devices unless the game is a tournament match.
- Rankings reward playing often; a host and friends can still arrange easy games, limited by the daily XP cap.
- Single server (see above). A game in progress survives a restart, but players are cut off until the server is back.
- Media goes to local disk unless a bucket is configured. The S3 path is tested against a local stand-in (moto), not a real cloud account.
- No password reset or email verification.
- No nickname profanity filter (the host can remove players).
- Participant data (nicknames, answers) is kept until deleted from the database. If children will play, decide a retention period and review privacy law first.
- Hindi/English covers the player and projector screens (buttons on the projector controls stay English); the host dashboard is English.
- Load was tested on one machine, not over real classroom Wi-Fi or on physical phones.
