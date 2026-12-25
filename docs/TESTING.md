# Testing

```bash
createdb quizmela_test          # role quiz / password quiz; the tests WIPE it
npm run lint && npm run typecheck && npm test && npm run build
```

Browser tests need Python Playwright, a built app, and a migrated `quizmela` database (`npm run db:push`). Stop every other copy of the app using that database first, or its AI worker takes the test's jobs.

| Test | Covers |
|---|---|
| `python tests/e2e.py http://localhost:3000` | build a quiz and play it (start the server yourself, no AI key) |
| `python tests/multiplayer_e2e.py` | host and five browsers, server restart (needs opencv-python) |
| `python tests/phase5_e2e.py` | accounts, teams, a tournament |
| `python tests/phase6_e2e.py` | documents to a live game, stand-in model |
| `python tests/phase7_e2e.py` | analytics screens |
| `python tests/phase8_e2e.py` | email confirmation, account, reset, deletion, health page, legal pages, three screen sizes |

## Load and volume

- `tests/load-run.sh` runs scenarios A–F against a database `quizmela_load`; `tests/load-docs.ts` is G. Database timings need `pg_stat_statements`. Results: [LOAD_TESTS.md](LOAD_TESTS.md).
- `VOLUME_DATABASE_URL=... npx tsx tests/volume.ts` fills a scratch database with 200,000 answers and times the reports.

## Not covered

Real phones and networks, a real AI model, a real email provider, a real S3 account, browsers other than Chromium, runs lasting hours.
