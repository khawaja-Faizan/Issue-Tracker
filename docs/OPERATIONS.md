# Operations handover

## Deploy

1. Provision MongoDB Atlas database and a least-privilege application user. Restrict network access.
2. Deploy Node API on an HTTPS-capable managed platform, with environment variables documented in `LOCAL_ENVIRONMENTS.md` and README (actual values via platform secret manager).
3. Build frontend with `npm run build -w apps/web` and deploy `apps/web/dist` to static HTTPS hosting.
4. **Recommended:** serve the API through the same public origin at `/api` using reverse proxy/rewrite. Ensure cookies and proxy headers are configured safely.
5. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `TRUST_PROXY=true`, `WEB_ORIGIN=https://your-public-origin.example`.
6. Obtain approval for writes to an existing database. Seed only synthetic accounts with strong unique passwords (`npm run seed`). Change passwords before sharing demo credentials.
7. Verify `/api/health`, sign-in, client A/B isolation, admin actions, browser mobile view and CI.

## Environment variables (names only)

`NODE_ENV`, `PORT`, `MONGODB_URI`, `SESSION_SECRET`, `WEB_ORIGIN`, `COOKIE_SECURE`, `TRUST_PROXY`, `SEED_ADMIN_PASSWORD`, `SEED_CLIENT_PASSWORD`, `VITE_API_URL`.

## Monitoring

Watch `/api/health`, host CPU/memory, HTTP 5xx rate, failed logins, database availability, and application error logs. Avoid logging credentials or request bodies.

## Backups

For Atlas use managed backups appropriate to the selected tier or `mongodump` with a dedicated read-privileged backup account. Example for a local isolated copy:

```bash
mongodump --uri="$MONGODB_URI" --archive=backup.archive.gz --gzip
mongorestore --uri="$RESTORE_TEST_URI" --archive=backup.archive.gz --gzip --drop
```

**Do not run `--drop` against production.** Restore only into a disposable isolated test database, then verify expected organisation/ticket counts and a known ticket ID. Record the date, command, expected/actual counts and screenshots/logs in `docs/RESTORE_EVIDENCE.md`. Delete unencrypted backup archives securely after testing. Atlas tiers vary in backup capabilities.

## Rollback

Retain the previous known-good deployment artifact and Git commit. Revert the application to that artifact through the hosting platform. Avoid destructive schema changes in the MVP; deploy backwards-compatible schema changes first. If data rollback is necessary, evaluate restore impact and customer data loss before acting.

## Incident runbook

1. Check health endpoint and recent deployment.
2. Inspect sanitized logs and database connectivity.
3. If regression, roll back the app.
4. If database issue, follow recovery process and verify data integrity.
5. Document root cause, mitigation and follow-up tests.

## Runtime and data safeguards

Atlas (or a MongoDB replica set) is required for atomic ticket/audit writes. API startup validates secret length, port and production HTTPS/cookie settings. Failed startup/driver errors are sanitized; check environment values privately and do not enable raw driver debugging in shared logs. Shutdown drains HTTP requests before closing session and model connections.

The seed inserts missing demo accounts without updating existing credentials or activation state. It is sequential and intended for a dedicated demo database. Existing demo identities should retain their intended role and tenant; do not use seeding for user administration or password resets. Never run it automatically against production.

Login throttling tracks failed attempts per IP in process memory. Provide shared/edge rate limiting before deploying multiple API instances. Match trusted proxy hops to the actual network; the current boolean setting trusts one hop. Production requires same-origin HTTPS, exact `WEB_ORIGIN`, and JSON write requests; do not relax cookies/CORS without revisiting CSRF controls.

Serve the frontend with history fallback to `index.html` for direct `/tickets/:id` URLs, preserving `/api` routing to Express. Local Chrome desktop/mobile workflows are verified; deployed/cross-browser verification, alerting and a real backup restore remain pending.

## Accounts, SMTP and socket deployment

Read `ACCOUNTS_NOTIFICATIONS.md` before enabling public registration/invitations. Provision the new sparse company-key, notification owner/event/unread and activation digest/TTL indexes in staging; do not drop or backfill live indexes without an approved migration. Configure SMTP secrets via the hosting secret manager and keep `DEV_ACTIVATION_LINKS` disabled in production. Mail failure leaves a pending account for manual resend; there is no automatic mail queue.

Proxy `/socket.io` HTTP polling and WebSocket upgrades to the same Node service as `/api`. Preserve Origin and trusted proxy headers. Test admin-only handshake rejection, logout disconnection, reconnect/offline recovery and read-state sync across tabs under HTTPS. Multiple instances require a shared adapter/load-balancer strategy and shared rate limiting. Define notification retention and monitor mail failures, connection churn and fallback polling. Never enable SMTP protocol debugging or log invitation bodies/URLs.

## Safe startup diagnosis

Startup failures emit a `startup_failed` JSON event with the failing stage (`configuration`, `database`, `application` or `http`). Configuration failures include a fixed instruction naming the setting to correct; known database authentication/DNS/connection failures use allowlisted hints. Raw driver messages, connection strings, passwords, causes and stacks are never included. An unclassified database failure does not prove an Atlas IP-list problem: inspect credentials, cluster availability and network access privately.

On hosted services, use `NODE_ENV=production`, `COOKIE_SECURE=true`, a separate 32+ character session secret, and the exact assigned HTTPS `WEB_ORIGIN` without a trailing slash/path. Publish the diagnostic change to the branch selected by the affected Render service, then inspect the new event before changing unrelated configuration.
