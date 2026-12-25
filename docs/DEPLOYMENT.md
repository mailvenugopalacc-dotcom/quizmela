# Deployment

Nothing has been deployed. These steps have not been run against a real server or domain.

## Recommended: one server

One Linux server with 2 CPUs and 4 GB, running `docker-compose.yml`: PostgreSQL, a one-off migration step, the app, and Caddy for HTTPS. It is the simplest setup that fits this app, which must run as a single long-lived process. Serverless hosting (for example Vercel) cannot run it.

| Option | Good | Cost of it |
|---|---|---|
| One server + compose (recommended) | Cheapest, one place to look | You patch it and check backups; a server failure is an outage |
| App host (Render, Railway, Fly.io) + managed PostgreSQL | Less upkeep, managed backups | Costs more; needs S3 for media or a persistent disk; keep one instance |

### First release

1. Create the server, allow only ports 22, 80 and 443, install Docker.
2. **DNS:** add an `A` record (and `AAAA` if the server has IPv6) for your domain pointing at the server.
3. Put the code on the server, `cp .env.example .env`, set `DOMAIN`, `POSTGRES_PASSWORD`, `APP_URL`, email settings and `SUPPORT_EMAIL`.
4. `docker compose up -d --build`. Caddy gets and renews the TLS certificate itself once DNS resolves.
5. Check `https://<domain>/api/ready`, register, then `docker compose exec app node --import tsx scripts/admin.ts make-admin you@example.com` to see `/admin/system`.
6. Point an outside uptime monitor at `/api/ready`. Alerts from inside the app cannot fire if the server is down.

## Free test hosting and phone install

For trying it out only; not yet run.

1. Push the code to a private GitHub repository.
2. Create a free PostgreSQL database at Neon and copy its connection string.
3. On Render, choose New > Blueprint, pick the repository (`render.yaml`) and paste the string as `DATABASE_URL`.

Limits: the service sleeps after 15 minutes without traffic and takes about a minute to wake; it has 512 MB and a small share of a CPU; uploaded pictures are lost on restart unless `S3_BUCKET` is set; the load test results do not apply to it.

**Phone:** open the site, then Chrome menu > Add to Home screen (Android), or Safari Share > Add to Home Screen (iPhone). It needs a connection; there is no offline mode and no app-store listing.

## Environments

| Environment | Database | Notes |
|---|---|---|
| Local | `quizmela` | `npm run dev` |
| Testing | `quizmela_test` | **wiped by the tests** |
| Staging | its own, on its own server or compose project | a copy of production settings, separate keys and domain |
| Production | `quizmela` | real data |

Never share a database between two running apps: each one runs an AI worker and timers.

## Releasing and rolling back

1. CI (`.github/workflows/ci.yml`) must pass. It does not deploy anything.
2. Release to staging, try a game.
3. Back up production, tag the release (`git tag`), then `docker compose up -d --build`. Running games resume after the restart; players are cut off while it restarts, so release outside class hours.

**Roll back:** check out the previous tag and run the same command. Migration 001 only adds columns, tables and indexes, so earlier code still runs against it. If a later migration ever is not additive, rolling back means restoring the backup.

## Backups and recovery

Proposed targets, to confirm: **RPO 24 hours** (nightly backup), **RTO 2 hours** (new server, restore, DNS). Lower RPO needs PostgreSQL point-in-time recovery or a managed database. The RTO has not been rehearsed.

**Without Docker** (tested): run `scripts/backup.sh /var/backups/quizmela` nightly from cron; check it with `scripts/verify-backup.sh <dump> "$DATABASE_URL"`; restore into an empty database with `scripts/restore.sh`.

**With compose** (not tested): the database port is not exposed, so dump through the containers.

```bash
docker compose exec -T db pg_dump -U quiz -Fc quizmela > db-$(date +%F).dump
docker compose exec -T app tar -czf - -C /app/uploads . > uploads-$(date +%F).tar.gz
# restore into a new, empty database
docker compose exec -T db createdb -U quiz restored
docker compose exec -T db pg_restore -U quiz -d restored --no-owner --exit-on-error < db-YYYY-MM-DD.dump
```

Copy backups to another machine or bucket and encrypt them: they contain personal data. A backup is not working until you have restored one.

With S3 storage, turn on bucket versioning; media is then not in these backups.

## Estimated monthly cost

Estimates only; check current prices before deciding.

| Item | About |
|---|---|
| Server, 2 CPU / 4 GB | US$24 at [DigitalOcean](https://www.digitalocean.com/pricing/droplets); Hetzner lists cheaper plans, but prices and availability changed during 2026 |
| Off-server backup storage | a few dollars |
| Domain | about US$1 a month, paid yearly |
| Email service | free tiers usually cover a small school; not priced |
| AI generation | billed per use by the model provider; not measured, no key was available |
| Managed alternative | app host plus managed database, not priced |
