# Security

Audit and findings: [AUDIT.md](AUDIT.md).

## In place

| Area | What |
|---|---|
| Passwords | scrypt hashes; unknown emails take as long as wrong passwords |
| Sessions | Random token, stored hashed; HttpOnly, SameSite cookie, `Secure` with `COOKIE_SECURE=1`; sign out everywhere; changing or resetting a password ends other sessions |
| Recovery | Single-use, expiring email links; token in the URL fragment so it is not logged |
| Access | Every id route checks ownership (`tests/access.test.ts`); admin page answers 404 to others |
| Games | Server-side timing and scoring; answers hidden until reveal; one answer per question; hashed rejoin tokens |
| Requests | Origin check on writes and sockets; body and upload limits; rate limits on sign-in, registration, PIN, AI, export |
| Browser | CSP, `nosniff`, frame and referrer policy, HSTS over HTTPS |
| Files | Type detected from content; random names; per-account quota; zip bombs refused |
| Web import and AI | Private network addresses blocked; document text treated as data; daily token budget; nothing publishes without review; keys stay on the server |
| Data | Parameterised SQL; spreadsheet formulas escaped; export and deletion by the user |

## Known weak points

- CSP allows inline scripts (Next.js needs it here), so it is a weaker guard against injected script.
- Rate limits are in memory: reset by a restart, and per address, so a whole school shares them.
- Registration reveals whether an email has an account. Email confirmation is not required to use the site.
- No two-factor sign-in. No nickname profanity filter.
- Anyone with a media link can open it.
- No outside penetration test. Testing was this project's own tests and probes, not a scanner such as OWASP ZAP.
- The privacy, terms and cookie pages are drafts. Have them reviewed, especially for children's data, before opening to the public.

## If something goes wrong

1. Change the leaked key or password; `npm run admin -- reset-password <email>` for an account.
2. End sessions: `delete from auth_sessions;` signs everyone out.
3. Keep the logs, note the time, restore from backup if data was altered.
4. Tell affected people as your local law requires.

Report a problem to the address in `SUPPORT_EMAIL`.
