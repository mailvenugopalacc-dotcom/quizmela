# Production checklist

- [ ] Server and domain; DNS points at it; HTTPS works
- [ ] `.env`: `COOKIE_SECURE=1`, `TRUST_PROXY=1`, strong `POSTGRES_PASSWORD`, `APP_URL`
- [ ] Email provider set; a real reset and confirmation mail arrive
- [ ] `SUPPORT_EMAIL` set
- [ ] Privacy, terms and cookie pages reviewed and completed
- [ ] `RETENTION_DAYS` decided, especially if children play
- [ ] Admin account made with `scripts/admin.ts`
- [ ] Nightly backup, copied off the server
- [ ] One restore rehearsed on a spare machine; time noted against the RTO
- [ ] Outside uptime monitor on `/api/ready`; `ALERT_WEBHOOK_URL` set and an alert seen
- [ ] CI green on GitHub; Docker image builds
- [ ] Staging release, one real game with real phones on real Wi-Fi
- [ ] AI key set and question quality and cost checked (if using AI)
- [ ] S3 bucket tested (if using S3)
