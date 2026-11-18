# 05 — Operations handover

Prepared 18 November 2026 for the assessment deployment. Source branch: `staging-branch`. Public origin: <https://zartash-portal-staging.onrender.com>. This is a production-style assessment service, not a claim of production operating maturity.

## Deployment and environment separation

Use two distinct Render Node web services: development follows the development branch and targets `zartash_dev`; staging follows `staging-branch` and targets `zartash_staging`. Each service has its own session secret and actual HTTPS origin. A Git merge copies code, not database data or host settings.

Staging setup/repeatable release:

1. Connect the private GitHub repository and select `staging-branch` at the repository root.
2. Use Node 22 (project minimum 20.19), build command `npm ci && npm run build`, start command `npm start`, and health path `/api/health`.
3. Store credentials only in Render environment settings. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, the assigned `WEB_ORIGIN` without a trailing slash, and `TRUST_PROXY=true` only for the reviewed single-hop hosting proxy. Allow Render to supply its port. Confirm Atlas access/network permissions privately.
4. Confirm CI for the intended commit. Commit/push reviewed changes, trigger deployment and record Render's deployed revision. Automatic deployment must still respect the chosen release policy; a green CI job is not proof of deployment completion.
5. Check HTTPS health/login, all three reviewer logins, core request work, tenant isolation, private notes/files and socket reconnects. Record results in `02_RUNNING_DEMONSTRATION.md`.
6. Seed synthetic data only deliberately, never as startup/build/pre-deploy automation. Existing identities/passwords are preserved, not reset, by seed commands. Live writes need explicit owner authorization.

One Node service serves the built frontend, API and sockets under the same origin. Atlas stores records, sessions, notifications and private attachments. Do not rely on Render's ephemeral local disk for uploaded files or backups.

## Configuration names only

| Group                                   | Variables / settings                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Required service secrets                | `MONGODB_URI`, `SESSION_SECRET` (unique random 32+ characters).                                                  |
| Runtime and browser security            | `NODE_ENV`, host-provided `PORT`, `WEB_ORIGIN`, `COOKIE_SECURE`, `TRUST_PROXY`.                                  |
| Optional seed identity/password inputs  | `SEED_ADMIN_EMAIL`, `SEED_CLIENT_A_EMAIL`, `SEED_CLIENT_B_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_CLIENT_PASSWORD`. |
| Invitation delivery                     | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`.                              |
| Local-only invitation fallback          | `DEV_ACTIVATION_LINKS`; keep disabled in deployed production mode.                                               |
| Optional public frontend build settings | `VITE_API_URL` (default `/api`), `VITE_SOCKET_PATH` (default `/socket.io`); never secrets.                       |

Local profile files are ignored. Use explicit `npm run dev:development` or `npm run dev:staging`. On this staging branch `npm run dev` currently aliases staging following the owner's commit `c7e447a`; do not assume the alias selects development. `npm start` uses hosting/shell variables and does not load either local file.

## Hosting constraints and invitation delivery

Render documents idle spin-down/cold starts, shared free-instance allowances, ephemeral local files and blocked outbound SMTP ports 25/465/587 for Free web services. Wake the assessment site before presenting; quotas must be checked in the hosting account. Standard SMTP invitations cannot be assumed to work on this plan. Verify an allowed provider/port, move to a suitable plan or separately implement an approved email-API transport. None of those delivery changes is claimed completed here. Do not work around the constraint by relaxing production mode or exposing activation tokens. [Render Free documentation](https://render.com/docs/free), reviewed 18 November 2026.

## Health, logs and incident response

`GET /api/health` is the application health endpoint. On 18 November the public endpoint returned HTTP 200 with `status: ok`; this does not prove every dependency or user journey. Monitor health/availability, 5xx rate, failed logins, Atlas capacity/connectivity, service resource use and invitation/socket failures. Actual external alerting has not been configured/verified in this exercise.

Use Render logs and allowlisted events such as `startup_failed` (configuration/database/application/http stage), `request_failed` and `session_store_failed`. Logs intentionally omit raw driver errors, bodies, credentials, tokens and full connection strings. Request correlation and richer redacted telemetry remain improvements.

For an incident: check health and deployment revision; inspect sanitized startup/runtime events; check Atlas and host configuration privately; roll back an application regression; verify restored service and document cause, mitigation and follow-up evidence. Never paste secrets or raw driver dumps into a public issue.

## Backup and recovery

The owner used MongoDB Database Tools 100.20.1 to dump `zartash_dev` into a compressed private archive and restore it through namespace mapping into isolated `zartash_restore_dev`. No `--drop` was used. All 36 document counts matched and activity/attachment parent links were verified with read-only queries. A permission failure was resolved by granting `readWrite` specifically on the destination database.

Exact sanitized commands, archive fingerprint and comparison table are included in [the recorded restore demonstration](#recorded-development-restore-demonstration) below. The private configuration/archive remain Git-ignored. Do not rerun an insert restore into an already populated target or replace a live database without a separately approved recovery plan. Application login, opening a recovered file and recovered-copy isolation checks remain pending.

For routine operation, agree a backup frequency/retention policy and recovery objectives with the owner; choose Atlas capabilities appropriate to its tier or a reviewed scheduled logical backup. Use suitable database-scoped permissions and private/encrypted off-host storage. Record each recovery exercise, including a known request and file. Compression alone is not encryption. No automated schedule or production recovery-time guarantee is claimed.

## Rollback

Record the current and previous known-good deployment commit before releasing. If a release regresses, use Render's available rollback to the known-good deploy, or revert the offending commit in Git and deploy that reviewed revert. Verify the deployed revision, health, role logins and isolation afterward. Render Free limits available historical rollback deploys; confirm the target exists before relying on it.

Application rollback does not reverse database writes. The current schema additions preserve legacy records, but review compatibility before every rollback. Data recovery is a separate procedure requiring approval, a fresh/isolated target and assessment of data loss; do not use destructive restore flags as an application rollback shortcut. Neither a Render rollback drill nor recovered application startup has been performed as part of this packet preparation.

## Local reviewer setup

Create only `apps/api/.env.development` and `apps/api/.env.staging` privately. Provide each with its correct database URI and a different random session secret of at least 32 characters. Both local profiles use `NODE_ENV=development`, `PORT=4000`, `WEB_ORIGIN=http://localhost:5173`, `COOKIE_SECURE=false` and `TRUST_PROXY=false`. These are local settings, not hosted production settings. No frontend `.env` is needed: the frontend defaults to `/api` and `/socket.io` on the local proxy.

`npm run dev:development` selects development; `npm run dev:staging` selects staging. The current root `npm run dev` shortcut selects staging by owner choice in c7e447a. Selection is explicit, not automatic Git-branch detection. Stop the running local pair before switching because both use ports 5173/4000. Profiles never fall back to a different file; selected local values override matching shell exports. `npm start` reads hosting/shell variables only. Never copy staging credentials to invent development credentials.

For an empty synthetic review database, deliberately configure `SEED_ADMIN_PASSWORD` and `SEED_CLIENT_PASSWORD` and run the matching `npm run seed:development` or `npm run seed:staging` command. Passwords must be at least 12 characters, at most 72 UTF-8 bytes and meet the seed validation policy. Optional seed emails configure distinct normalized identities; existing accounts are preserved, not renamed, reset or reactivated. No seed command runs automatically. Core tests use disposable MongoDB and require neither these private files nor SMTP.

Local invitation testing can explicitly opt into `DEV_ACTIVATION_LINKS=true`; this exposes one-time links only to authenticated admins in local development. It is disabled in production. Hosted invitations need an allowed, verified delivery path. Public registration/sign-in do not need SMTP, and registration does not prove email ownership.

## Recorded development restore demonstration

**Status: DATABASE-LEVEL RESTORE VERIFIED. Application-level recovery checks remain pending.**

### Demonstration

- Date: 18 November 2026.
- Source: `zartash_dev` on the configured Atlas cluster.
- Isolated restore destination: `zartash_restore_dev`.
- Tools: MongoDB Database Tools `100.20.1` (`mongodump` and `mongorestore`).
- Backup interval in user-provided logs: 14:41:10–14:41:11 PKT (UTC+05:00).
- Read-only database verification: 09:55:10 UTC / 14:55:10 PKT.
- Historical backup archive: `backups/restore-demo/dev.archive.gz` (private and Git-ignored at verification). The owner later removed the old development backup/configuration during folder cleanup; the recorded fingerprint and verified results below remain historical evidence.
- Archive size: 38605 bytes.
- Archive SHA-256: `3dbeac112e9bd0f14c8c552a2cc1f69c723e9bbb33181a560f279399db1bbda0`.

The owner ran the backup and restore commands. The first restore failed because the database account lacked `listCollections` access to the destination; its summary reported zero restored documents. The owner then granted database-scoped `readWrite` access and reran the restore. The final terminal response was not directly accessible to the assistant; successful recovery was independently checked with read-only Atlas queries. No source database records were changed by those verification queries.

### Commands used

Run from the repository root using the installed tools directory. The private YAML configuration contains the connection URI and is not included in this evidence.

```bash
/Users/selteq/Documents/Faizan/projects/mongodb-database-tools-macos-x86_64-100.20.1/bin/mongodump \
  --config=backups/restore-demo/backup.yml \
  --db=zartash_dev \
  --archive=backups/restore-demo/dev.archive.gz \
  --gzip
```

```bash
/Users/selteq/Documents/Faizan/projects/mongodb-database-tools-macos-x86_64-100.20.1/bin/mongorestore \
  --config=backups/restore-demo/backup.yml \
  --archive=backups/restore-demo/dev.archive.gz \
  --gzip \
  --nsInclude='zartash_dev.*' \
  --nsFrom='zartash_dev.*' \
  --nsTo='zartash_restore_dev.*' \
  --stopOnError
```

The namespace mapping restores into the separate recovery database. No `--drop` was used. These are evidence of the executed steps, not instructions to rerun into an already populated destination.

### Count comparison

Expected counts come from the owner's backup log. Actual counts were independently queried from `zartash_restore_dev` on the date above.

| Collection         | Expected in backup | Actual restored | Result    |
| ------------------ | -----------------: | --------------: | --------- |
| users              |                  3 |               3 | Match     |
| organisations      |                  2 |               2 | Match     |
| tickets            |                  5 |               5 | Match     |
| ticketactivities   |                 15 |              15 | Match     |
| notifications      |                  7 |               7 | Match     |
| ticketimages       |                  2 |               2 | Match     |
| sessions           |                  2 |               2 | Match     |
| accountactivations |                  0 |               0 | Match     |
| zartash_dev        |                  0 |               0 | Match     |
| zartash_dev_user   |                  0 |               0 | Match     |
| **Total**          |             **36** |          **36** | **Match** |

Both empty `zartash_dev`/`zartash_dev_user` collections were present in the source backup log and recovered without modification; they are not application models. No cleanup was performed.

Additional read-only checks found **zero activity records without a parent ticket** and **zero attachments without a parent ticket**. These checks confirm record counts and parent relationships; they do not establish byte-for-byte equivalence of all documents or successful application recovery.

### Remaining application verification

- [ ] Select a known recovered request and compare its content with the expected case.
- [ ] Run a temporary local application against the restored copy and verify admin/client login.
- [ ] Open the recovered request, its history and an attachment.
- [ ] Verify that client users cannot see internal notes or another company's requests/files.
- [ ] Capture sanitised screenshots or terminal evidence without connection strings, passwords, tokens or private customer content.

Do not describe these remaining checks as passed until they have been executed. No staging recovery, destructive database operations or staging writes were performed in this demonstration.

## Recorded staging backup

**Status: STAGING DATABASE-LEVEL RESTORE VERIFIED on 18 November 2026. Recovered application checks remain pending.**

- Source database: `zartash_staging`.
- Intended isolated recovery destination: `zartash_restore_staging`.
- Backup archive: `backups/restore-demo-staging/staging.archive.gz` (private, Git-ignored, excluded from the submission ZIP).
- Private tool configuration: `backups/restore-demo-staging/staging-backup.yml` (not included in the submission).
- Archive file modification time: 18 November 2026, 16:22:53 PKT (UTC+05:00).
- Compressed size: 2485 bytes.
- Archive SHA-256: `68ed17976c10dd4c79f4dfd9588d175409e0c0dd01a85bcc6c3550cbae2fbd3d`.
- Local inspection: gzip was fully read to validate its checksum without printing or storing database contents. This confirms a readable, non-empty gzip stream; it does not prove a complete MongoDB backup or successful restore.

The owner reports completing the staging backup. No dump completion log or per-collection snapshot counts were supplied for this staging run. The earlier configuration-path failure occurred before the corrected command; it is not a successful-backup log. Do not substitute the 36 historical development documents for staging counts.

### Staging commands

Backup command matching the current local file layout:

```bash
/Users/selteq/Documents/Faizan/projects/mongodb-database-tools-macos-x86_64-100.20.1/bin/mongodump \
  --config=backups/restore-demo-staging/staging-backup.yml \
  --db=zartash_staging \
  --archive=backups/restore-demo-staging/staging.archive.gz \
  --gzip
```

Restore command supplied to the owner, who reports successful execution. The final terminal summary was not supplied; the resulting database contents were independently verified read-only as recorded below:

```bash
/Users/selteq/Documents/Faizan/projects/mongodb-database-tools-macos-x86_64-100.20.1/bin/mongorestore \
  --config=backups/restore-demo-staging/staging-backup.yml \
  --archive=backups/restore-demo-staging/staging.archive.gz \
  --gzip \
  --nsInclude='zartash_staging.*' \
  --nsFrom='zartash_staging.*' \
  --nsTo='zartash_restore_staging.*' \
  --stopOnError
```

Restore only into a fresh, isolated destination with appropriate database-scoped permissions. Avoid source updates during the simple demonstration backup. Do not rerun the backup over retained evidence or insert a restore into an already populated destination without a reviewed plan. The owner performed the isolated staging restore. Documentation verification used read-only queries and did not rerun restore, delete records, overwrite a database or change credentials.

### Independent staging recovery verification

Read-only Atlas verification completed at **16:30:36 PKT (UTC+05:00), 18 November 2026**. Counts were compared with the current staging source, not an extracted historical archive snapshot. Source data can change after a backup, so this comparison does not establish a point-in-time backup policy.

| Collection         | Current staging source | Recovered copy | Result    |
| ------------------ | ---------------------: | -------------: | --------- |
| accountactivations |                      0 |              0 | Match     |
| notifications      |                      3 |              3 | Match     |
| organisations      |                      2 |              2 | Match     |
| sessions           |                      2 |              2 | Match     |
| ticketactivities   |                      3 |              3 | Match     |
| ticketimages       |                      0 |              0 | Match     |
| tickets            |                      3 |              3 | Match     |
| users              |                      3 |              3 | Match     |
| zartash_staging    |                      0 |              0 | Match     |
| **Total**          |                 **16** |         **16** | **Match** |

For `users`, `organisations`, `tickets`, `ticketactivities`, `notifications` and `ticketimages`, the source and recovered documents were also compared in memory using canonical BSON-aware serialization and hashes; all matched. No record contents, credentials or per-record hashes were printed or written to submission files. Sessions and other collections were checked by count only.

No activity record was missing its parent ticket. Both databases contain zero attachment documents, so the attachment comparison is an empty-set match, not proof of attachment recovery. The recovery destination has one extra collection beyond the source; it was left untouched and is excluded from the source totals above. No cleanup was performed.

### Remaining staging recovery evidence

- [x] Owner reports successful backup and isolated restore; local archive integrity/fingerprint recorded.
- [x] Source and recovery collection counts match: nine collections, 16 documents.
- [x] Six core collections match at document-content level; activity parent links checked.
- [ ] Retain the actual dump/restore completion logs, if available, without credentials.
- [ ] Verify recovered application login and company/internal-note/file isolation.
- [ ] Demonstrate an attachment-bearing recovery if required; the staging snapshot contains no attachments.

The historical development-to-isolated-copy recovery and the new staging-to-isolated-copy recovery are both verified at database level. Neither demonstration is claimed to prove successful application-level recovery or a recovery-time/data-loss guarantee.
