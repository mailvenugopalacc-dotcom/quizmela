# Environment variables

Copy `.env.example` to `.env`. Never commit `.env`.

## Required in production

| Name | Value |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `TRUST_PROXY` | `1` behind a reverse proxy (reads the client address from `X-Forwarded-For`). Leave `0` if clients connect directly, or anyone can fake their address |
| `COOKIE_SECURE` | `1` over HTTPS (also turns on HSTS) |
| `DOMAIN`, `POSTGRES_PASSWORD` | Only for `docker compose`. Use a long password of letters and digits (it goes into a URL) |

## Email, support and alerts (off until set)

| Name | Meaning |
|---|---|
| `SMTP_URL`, `MAIL_FROM`, `APP_URL` | All three switch on password reset and email confirmation |
| `SUPPORT_EMAIL` | Shown on the Help page |
| `ALERT_WEBHOOK_URL`, `ALERT_ERRORS` (10) | Where alerts are posted; errors per minute that trigger one |

## AI (off until a key is set; usage is billed to the key)

| Name | Default |
|---|---|
| `AI_PROVIDER` | `anthropic` (or `openai`, `gemini`) |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY` | empty |
| `ANTHROPIC_BASE_URL`, `OPENAI_BASE_URL`, `GEMINI_BASE_URL` | the provider's |
| `AI_MODEL` | `claude-sonnet-5-6`; required for the others |
| `AI_CHECK_PROVIDER`, `AI_CHECK_MODEL` | same as above |
| `AI_PRICE_INPUT`, `AI_PRICE_OUTPUT` | empty (no cost shown) |
| `AI_DAILY_TOKENS`, `AI_TIMEOUT_MS`, `AI_WORKERS`, `AI_RETRY_MS` | 2000000, 180000, 2, built-in backoff |

## Storage, limits and behaviour

| Name | Default | Meaning |
|---|---|---|
| `PORT` | 3000 | |
| `UPLOAD_DIR` | `./uploads` | Media when no bucket is set |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | empty | S3-compatible media storage |
| `MEDIA_QUOTA_MB` | 500 | Per account |
| `UPLOAD_CONCURRENCY` | 4 | Large uploads at once |
| `REGISTER_LIMIT` | 60 | New accounts per address per hour |
| `JOIN_LIMIT` | 1200 | Joins per address per minute |
| `DB_POOL_MAX` | 20 | |
| `GAME_TTL_MINUTES` | 120 | Idle games are closed |
| `INTRO_MS` | 3000 | Countdown before a question |
| `RETENTION_DAYS` | keep | Anonymise old guest nicknames |
| `BACKUP_KEEP_DAYS` | 14 | `scripts/backup.sh` |
| `LOG_LEVEL` | | `silent` turns logs off |
