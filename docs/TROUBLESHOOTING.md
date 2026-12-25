# Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| `/api/ready` answers 503 | Database unreachable: check `DATABASE_URL` and that PostgreSQL is running |
| Signed out straight after signing in | `COOKIE_SECURE=1` but the site is opened over plain HTTP |
| Everyone is told "too many attempts" | Behind a proxy with `TRUST_PROXY=0`, so all visitors look like one address |
| Players can't connect, pages work | The proxy isn't forwarding WebSockets, or the page origin differs from the `Host` the app sees |
| QR code points to `localhost` | Open the host page by the address players will use |
| 411 "Send a Content-Length" | A client or proxy is sending chunked bodies |
| 503 while uploading | Too many large uploads at once (`UPLOAD_CONCURRENCY`) |
| "Email isn't set up" | Set `SMTP_URL`, `MAIL_FROM`, `APP_URL`; meanwhile `npm run admin -- reset-password <email>` |
| AI jobs fail or use another model | Check the key and `AI_MODEL`; make sure only one app uses this database |
| Scanned PDF or photo reads empty | `poppler-utils` and `tesseract-ocr` (with the language pack) not installed |
| Uploads gone after redeploy | `UPLOAD_DIR` isn't on a persistent volume |
| An error shows a reference | Search the logs for that value |

Logs are one JSON object per line on standard output (`docker compose logs app`). `/admin/system` shows memory, database, active games, job failures and the last hour's errors; its counters reset on restart.
