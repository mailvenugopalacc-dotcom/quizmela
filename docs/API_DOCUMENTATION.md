# API

All bodies are JSON unless stated. Errors are `{ "error": "message" }`. Signed-in routes use an HttpOnly cookie; writes from another origin are refused (403). Request bodies need `Content-Length` and are limited to 1 MB (media 51 MB, AI sources 26 MB, quiz import 5 MB). Responses carry `x-request-id`.

## Public

| Method and path | Purpose |
|---|---|
| `GET /api/health`, `GET /api/ready` | Process up; database reachable |
| `POST /api/auth/register` `{name,email,password}` | New account |
| `POST /api/auth/login`, `/logout` | Sign in, out |
| `POST /api/auth/forgot` `{email}` | Send a reset link (503 without email set up) |
| `POST /api/auth/reset` `{token,password}`, `/verify` `{token}` | Use an emailed link |
| `GET /api/pin/:pin` | Is there a game to join |
| `/api/t/:code` and `/register`, `/dispute`, `/withdraw` | Tournament pages for competitors (`x-entry` header) |
| `GET /uploads/:name` | Media by its long random name |

## Signed-in host (own data only)

| Path | Methods |
|---|---|
| `/api/me` | GET |
| `/api/account` | GET, DELETE (`{password}`) |
| `/api/account/export`, `/verify`, `/sessions`, `/password` | GET, POST, DELETE, PUT (`{password,newPassword}`) |
| `/api/quizzes`, `/api/quizzes/:id` | GET, POST / GET, PUT, DELETE |
| `/api/quizzes/import`; `/:id/duplicate`, `/:id/export`, `/:id/versions` | POST; POST, GET, GET and POST |
| `/api/public`, `/api/public/:id` | List public quizzes; POST copies one |
| `/api/bank`, `/api/bank/:id` | GET, POST / PUT, DELETE |
| `/api/upload`, `/api/media`, `/api/media/:id` | POST (multipart); GET; DELETE |
| `/api/samples`, `/api/samples/:n` | GET; POST |
| `/api/ai` | GET, POST (older one-step generator, same token budget) |
| `/api/games`; `/:id/report`, `/:id/csv` | GET, POST `{quizId,rules?,allowLateJoin?}`; GET |
| `/api/presets`, `/api/presets/:id` | GET, POST; DELETE |
| `/api/tournaments`, `/:id` | GET, POST; GET, POST `{action}` |
| `/api/profile`, `/api/friends`, `/api/organization` | GET/PUT; POST/DELETE; POST/DELETE |
| `/api/leaderboard`, `/api/leaderboard-filters` | GET |
| `/api/admin/system` | GET, `admin` role only (others get 404) |

## AI generator (`/api/ai-gen`)

`GET status`; `sources` GET, POST (file, `{kind:"text"}` or `{kind:"url"}`), DELETE `/:id`; `projects` GET, POST; `projects/:id` GET, PUT, DELETE; `/estimate` GET; `/items`, `/items/:key`, `/bulk`, `/analyse`, `/generate`, `/action`, `/retry`, `/cancel`, `/restore`, `/save`.

## Analytics (`/api/analytics`)

GET `me`, `choices`, `overview`, `questions`, `people`, `people/:id`, `topics`, `classes`, `classes/:id`, `live/:gameId`, `ask`, `report/:type` (`/csv`, `/xlsx`); POST `revision`, `ask`, `classes`; PUT, DELETE `classes/:id`; POST, DELETE `classes/:id/members` and `/quizzes`.

## Socket.IO

Same origin only, messages up to 10 kB, 40 events per 5 seconds per connection. Each call is acknowledged with `{ok:true,…}` or `{error}`.

| Event | Sent by | Data |
|---|---|---|
| `time` | anyone | clock sync |
| `host:join` | host (cookie) | `{gameId}` |
| `host:command` | host | `{command,arg?,at?}`: start, next, skip, pause, resume, skipQuestion, cancel, accept, end, lateJoin, team, captain, teamSwitch |
| `player:join` | player | `{pin,nickname,avatar?,entry?}` returns a token |
| `player:resume` | player | `{token}` |
| `player:team` | player | `{team}` |
| `player:answer` | player | `{index,answer,wager?}`; timed on arrival |

The server sends `state` snapshots and named events (`PLAYER_JOINED`, `ANSWER_ACCEPTED`, `ANSWER_REJECTED` and others) with `{eventId,type,sessionId,at,correlationId}`.
