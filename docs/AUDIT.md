# Phase 8 audit

Done before any code was changed. "Reproduced" means it was run against a production build on this machine; "Code" means found by reading.

## Critical

| # | Finding | Evidence |
|---|---|---|
| C1 | No request size limit. A 400 MB upload by a new account took memory from 289 MB to 1.35 GB before the "too large" refusal; a 60 MB body on the login route is read in full with no account. A few of these in parallel stop the server. | Reproduced |
| C2 | No backups and no restore procedure. | Code |

## High

| # | Finding | Evidence |
|---|---|---|
| H1 | Login rate limit is per address **and** email, so guessing across accounts is unlimited (40 of 40 tries accepted). Registration has no per-address limit; each call costs a password hash. | Reproduced |
| H2 | `Origin: null` throws inside the socket and API origin checks: the socket request hangs and logs an uncaught exception, the API answers 500. | Reproduced |
| H3 | Database pools have no `error` handler. A database restart raises an uncaught exception (Next.js happens to catch it). | Reproduced |
| H4 | If saving a question's scores fails, memory and database disagree and that question's points can be lost. A failed timer write can leave a question stuck. | Code |
| H5 | No graceful shutdown, health endpoint, monitoring or alerting. | Reproduced (`/api/health` is 401) |
| H6 | No password reset, email verification, account deletion or data export. | Code |
| H7 | No storage quota: one account can fill the disk with media. | Code |
| H8 | No CI, container file, deployment guide or migration history. | Code |

## Medium

| # | Finding | Evidence |
|---|---|---|
| M1 | No Content-Security-Policy or HSTS. | Reproduced |
| M2 | The older `/api/ai` route (no longer used by the interface) ignores the daily token budget and records no usage. | Code |
| M3 | 22 foreign keys have no usable index; deletes and joins will slow as data grows. | Reproduced (catalog query) |
| M4 | Expired login sessions are never deleted; no "sign out everywhere". | Code |
| M5 | Sign-in takes measurably less time for an unknown email (no hash is computed). | Code |
| M6 | No lint step. | Code |

## Accepted or by design (not changing)

- **Single server process.** Live games, rate limits and timers are in memory. Running two instances needs Redis and sticky routing. Scale up first; see DEPLOYMENT.md.
- **Uploaded media is readable by anyone who has the link** (long random names), so players need no account.
- **Registering an existing email says so.** Hiding it needs email delivery to be mandatory.
- **Roles are `host` and `admin`.** Every host sees only their own quizzes, games and reports, so a teacher is a host. Organisations are player groups and grant no access to anyone's content.
- **No payments.** None were configured.

## Checked and found sound

Server-side scoring and timing, one answer per player per question (database key), host-command ownership, hidden answers until reveal, hashed session and reconnection tokens, upload type detection by content, SSRF protection on web import, spreadsheet formula escaping, parameterised SQL, `npm audit` (0 advisories).

## Plan

1. Security: C1, H1, H2, M1, M2, M5 → each with a test that fails first.
2. Reliability and database: H3, H4, M3, M4, migrations.
3. Accounts and privacy: H6, H7.
4. Operations: H5, C2 (restore actually exercised), H8, M6.
5. Load tests A–G with measured results, security tests, browser journeys.
6. Documentation and final PASS / FAIL / NOT TESTED / NEEDS CONFIGURATION report.

Nothing will be deployed without approval.
