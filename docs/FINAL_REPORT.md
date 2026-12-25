# Production readiness report

**Verdict: ready for a staging deployment, not yet for the public.** The code passes its checks and load tests on one machine. Nothing has been deployed, and email, domain, backups on a real server and the legal pages still need you.

PASS = run and passed. NOT TESTED = not run. NEEDS CONFIGURATION = needs your accounts, keys or decisions.

## Acceptance

| Item | Status | Evidence |
|---|---|---|
| Fresh copy installs, lints, typechecks, builds | PASS | `git clone`, `npm ci`, all clean |
| Automated tests | PASS | 155 of 155, 16 files |
| Dependency advisories | PASS | `npm audit`: 0 |
| Secrets in code or browser bundle | PASS | pattern search of tracked files and `.next/static`: none (not a full scanner) |
| Critical findings resolved | PASS | C1, C2 below |
| Outside penetration test or scanner | NOT TESTED | |
| Accurate scoring, reconnection, concurrency | PASS | game tests, load A–F |
| Accurate analytics | PASS | checked against a hand-worked dataset |
| AI jobs: retry, timeout, no duplicates | PASS with a stand-in model | real model NEEDS CONFIGURATION |
| Backup and restore | PASS locally | 200,000 answers: backup 1 s, restore and compare 5.4 s, 37 tables match |
| Scheduled, off-server backups | NEEDS CONFIGURATION | |
| Monitoring and alerts | PASS locally | health endpoints, admin page, alert to a stand-in; real webhook and uptime monitor NEEDS CONFIGURATION |
| Email (reset, confirmation) | PASS with a stand-in mail server | provider NEEDS CONFIGURATION |
| S3 media | PASS against moto | real bucket NOT TESTED |
| Docker image build and compose start | NOT TESTED | image registry blocked here; `docker compose config` is valid |
| CI on GitHub | NOT TESTED | never pushed |
| Staging and production deployment | NEEDS CONFIGURATION | not done, waiting for your go-ahead |
| Domain and HTTPS | NEEDS CONFIGURATION | |
| Privacy, terms, cookie pages | NEEDS CONFIGURATION | drafts, need review |
| Payments | not built | by instruction: no provider configured |

## User journeys

Chromium only. Firefox, Safari and real devices: NOT TESTED.

| Journey | Status | Screen widths exercised |
|---|---|---|
| A registration | PASS | 1280, 820, 390 |
| B quiz creation, D publishing | PASS | 1920 to 390 |
| C AI generation | PASS (stand-in model) | 1366, 390 |
| E host starts, F join, G gameplay, H leaderboard | PASS | 1280, 390 |
| I tournament | PASS | 1366, 390 |
| J analytics, K report export | PASS | 1366, 390 |
| L account management | PASS | 1280, 820, 390 |

Tablet width was checked for A, B, D and L only. Accessibility: automated axe checks on audited screens found nothing; no screen-reader or full keyboard review was done.

## Security findings

Full list with evidence in [AUDIT.md](AUDIT.md).

| Finding | Now |
|---|---|
| C1 no request size limit | fixed, tested |
| C2 no backups | scripts written and a restore verified; scheduling is yours |
| H1 unlimited login spray and registration | fixed |
| H2 `Origin: null` crash, H3 database restart errors | fixed |
| H4 lost points if a save failed | fixed (retries, tested with a simulated outage) |
| H5 no shutdown, health or alerts | fixed |
| H6 no reset, verification, export, deletion | built and tested |
| H7 no storage quota | fixed |
| H8 no CI, container, migrations | written; CI and container NOT TESTED |
| M1–M6 headers, AI budget bypass, indexes, session cleanup, login timing, lint | fixed |

**Remaining:** inline scripts allowed by the CSP; rate limits in memory and per address; registration reveals existing emails; no two-factor sign-in or nickname filter; media readable by anyone with the link. See [SECURITY.md](SECURITY.md).

## Performance and load

| Scenario | Answers stored | Answer ack p95 | Join p95 |
|---|---|---|---|
| 100 in one game | 500/500 | 97 ms | 291 ms |
| 500 across 5 games | 2500/2500 | 179 ms | 820 ms |
| 1,000 across 10 games | 5000/5000 | 321 ms | 933 ms |
| 1,000 in one game | 5000/5000 | 645 ms | 2,626 ms |
| 50 games at once | 1500/1500 | 301 ms | 174 ms |
| 500 drop and reconnect | 1500/1500, all 500 back | 380 ms | 1,243 ms |

All targets met (one first-run miss explained in [LOAD_TESTS.md](LOAD_TESTS.md)). Server, database and players shared one 2-core machine with no real network. Runs lasted under a minute, so memory leaks over hours are NOT TESTED.

Changes for performance and stability: body and upload limits, pool limits and retries, new foreign-key indexes. Public pages download 390–510 KB on first visit (scripts 300–370 KB, compressed); I set no target and did not optimise the bundle.

## Architecture, database, infrastructure, cost

- One Node process plus PostgreSQL; one instance only ([ARCHITECTURE.md](ARCHITECTURE.md)).
- Versioned migrations, indexed foreign keys, automatic cleanup of expired sessions ([DATABASE.md](DATABASE.md)). Migrations were applied to local databases, not to a staging copy of real data.
- Recommended: one 2 CPU / 4 GB server with PostgreSQL, the app and Caddy. About US$25–35 a month before email and AI use (estimate) ([DEPLOYMENT.md](DEPLOYMENT.md)).
- Proposed recovery targets: lose at most 24 hours of data, be back within 2 hours. Not rehearsed.

## Outstanding risks

1. A single server: if it fails, the service is down until restored.
2. Never tried with real phones, a real network or TLS.
3. AI question quality and cost are unknown.
4. Children's data: decide retention and have the privacy text reviewed.
5. Deployment files have never run.

## What I need from you to go further

A server and domain, an email provider, and (optional) an AI key, entered into `.env` on the server, not in chat. Then follow [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md).
