# Architecture

One Node process (`server.ts`) serves the Next.js pages and REST API, the live game over Socket.IO, uploaded media, and a background worker for AI jobs. Data is in PostgreSQL.

```
browser ──HTTPS──> reverse proxy ──> Node: server/create.ts
                                       ├─ /api/health, /api/ready
                                       ├─ /uploads/*      media (disk or S3)
                                       ├─ /api/*          app/api route handlers
                                       ├─ pages           app/
                                       ├─ Socket.IO       server/engine.ts
                                       └─ worker          lib/gen/jobs.ts
                                              │
                                           PostgreSQL
```

| Path | Contents |
|---|---|
| `app/` | Pages; the API is in `app/api/[...path]`, `app/api/ai-gen`, `app/api/analytics` |
| `server/create.ts` | HTTP guards: security headers, body limits, health checks, origin check |
| `server/engine.ts` | Live game: phases, timers, answers, scoring, reconnection |
| `lib/scoring.ts`, `lib/rules.ts` | Scoring, game modes, special rounds |
| `lib/progress.ts`, `lib/tournaments.ts`, `lib/brackets.ts`, `lib/leaderboards.ts` | XP, achievements, tournaments, leaderboards |
| `lib/gen/` | AI generator: document reading, model calls, checks, job queue |
| `lib/analytics/` | Reports built from finished games |
| `lib/account.ts`, `lib/mail.ts` | Email confirmation, password reset, export, deletion |
| `lib/system.ts`, `lib/metrics.ts`, `lib/log.ts` | Health figures, alerts, JSON logs |
| `db/` | `schema.sql` (baseline) and `migrations/` |

## Rules the design depends on

- The server owns the clock, the answer key and every score. Correct answers are sent only at reveal.
- Commands and answers for one game are processed one at a time.
- A game plays a frozen copy of the quiz. Its state is in the database, so a restart resumes it.
- Each screen renders from a `state` snapshot sent for its role.
- Hosts see only their own data. Players hold a per-game token and need no account.

## One instance only

Live games, timers, rate limits and health counters are in memory, so run **one** app process. A second one would need the Socket.IO Redis adapter, routing that keeps every connection of a game on one instance, shared rate limits, and a shared job lock check. Get a bigger server first: 1,000 simulated players used under 400 MB and about half a core ([LOAD_TESTS.md](LOAD_TESTS.md)).

## Subscriptions (design only, nothing built)

Usage limits already exist per account: media storage, daily AI tokens, registration rate. Plans would add a `plans` table (limits) and `users.plan_id`, read where `MEDIA_QUOTA_MB` and `AI_DAILY_TOKENS` are read now, with plan changes written only by a signature-verified payment webhook. No payment code exists, and none should be switched on before it is tested with a real provider.
