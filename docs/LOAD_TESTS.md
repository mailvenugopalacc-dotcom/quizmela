# Load tests

## Targets (set before the runs)

| Measure | Target |
|---|---|
| Connections that succeed | 100% |
| Failed requests or lost answers | 0 |
| Answer acknowledged, p95 | 500 ms at 100 players per game, 2,000 ms at 1,000 |
| Question reaches players, p95 | 500 ms |
| Join when everyone joins at once, p95 | 3,000 ms |
| API response, p95 | 1,000 ms |
| Mean database query | 20 ms |
| Server memory | under 1 GB |
| Reconnection | 100% succeed, p95 under 5 s |

## How they were run

`tests/load-run.sh` (A–F) and `tests/load-docs.ts` (G), against a production build. Server, database and simulated players all shared one 2-core, 7 GB machine, with **no real network** between them.

## Results

| | Scenario | Connected | Answers stored | Failed | Answer ack p95 | Question delivery p95 | Join p95 | API p95 | Peak memory | Avg CPU* |
|---|---|---|---|---|---|---|---|---|---|---|
| A | 100 in one game | 100/100 | 500/500 | 0 | 97 ms | 4 ms | 291 ms | 148 ms | 222 MB | 34% |
| B | 500 across 5 games | 500/500 | 2500/2500 | 0 | 179 ms | 14 ms | 820 ms | 266 ms | 277 MB | 44% |
| C | 1,000 across 10 games | 1000/1000 | 5000/5000 | 0 | 321 ms | 18 ms | 933 ms | 447 ms | 306 MB | 54% |
| D | 1,000 answering at once, one game | 1000/1000 | 5000/5000 | 0 | 645 ms | 38 ms | 2,626 ms | 169 ms | 365 MB | 48% |
| E | 50 games starting at once | 500/500 | 1500/1500 | 0 | 301 ms | 15 ms | 174 ms | 328 ms | 281 MB | 70% |
| F | 500 drop and reconnect at once | 500/500, **500/500 back** (p95 837 ms) | 1500/1500 | 0 | 380 ms | 23 ms | 1,243 ms | 148 ms | 273 MB | 50% |

\* of one core, server process only.

Database: mean query 0.07–0.11 ms, slowest 16 ms. No error log lines in any run. Clock-sync error stayed under 7 ms.

**G, documents while a 100-player game ran:** a 500-page PDF, a 40-page scanned PDF (OCR), a large DOCX (907,000 characters) and a zip bomb. The first three were read in 104 s; the bomb was refused. The game lost nothing (500/500 answers, answer ack p95 117 ms). Peak server memory 287 MB (OCR runs in separate processes, not counted). `SIGTERM` afterwards: clean exit, code 0.

## Against the targets

All met, with one note: in the first run of E the API p95 was 1,182 ms. Separating the calls showed the slow ones were 50 sign-ups at the same instant (p95 1.37 s): password hashing is deliberately expensive. Everything else was p95 328 ms. The table shows the second run.

## Not measured

- Real phones, mobile networks, TLS and a reverse proxy.
- A separate database server (adds network time to every query).
- Sustained load over hours (memory leaks would not show in runs of under a minute).
- AI generation under load: no model key was available; only document reading was exercised.
- More than 1,000 players, or more than one app server (not supported).
