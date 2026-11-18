# Local development and staging profiles

Configure the files once, then select a command. Private files remain on disk when switching branches and are ignored by Git. The same implementation can run against either database; a branch is source history, not runtime configuration.

| Root command                              | API file                    | Database to configure |
| ----------------------------------------- | --------------------------- | --------------------- |
| `npm run dev` / `npm run dev:development` | `apps/api/.env.development` | `zartash_dev`         |
| `npm run dev:staging`                     | `apps/api/.env.staging`     | `zartash_staging`     |

For a new checkout, create only the two private files listed above. Set `MONGODB_URI` (including the correct database) and a different random 32+ character `SESSION_SECRET` in each. Set seed passwords only if seeding is required. Development seed emails retain the original defaults; staging identities can be set explicitly using the optional seed email variables. Variable names are documented below; no environment templates are kept in the repository. Never overwrite an existing profile or commit it.

Both commands run the existing Vite frontend on 5173 and Express API on 4000. Stop one before starting the other. No frontend `.env` is required: its built-in `/api` default and Vite API/socket proxy use the selected local backend. `NODE_ENV=development`, `COOKIE_SECURE=false`, `TRUST_PROXY=false` and `WEB_ORIGIN=http://localhost:5173` apply to both **local** profiles. A local staging session writes to the staging database during normal use; it is not a disposable copy. Different session secrets keep the environments' sessions separate; logging in again after switching is expected.

`loadEnvironment.js` accepts only `--environment=development` or `--environment=staging`, loads the named file relative to the API workspace, and rejects missing files or missing URI/session secret before connecting. It does not load the legacy `.env` for selected profiles. Selected file values override matching shell exports. Existing application validation still checks URI shape, secret length, origin and production security settings. Never put secrets in `VITE_*` variables.

The database name remains part of the configured URI: the loader does not rewrite it or guess credentials. Check each URI privately during initial setup. Branch selection is deliberately independent; automatic Git hooks would make database switching an implicit side effect of a checkout. Both branches should contain these scripts after the usual reviewed merge.

`npm run seed:development` and `npm run seed:staging` select the same profiles and execute the existing insert-only seed flow. They are explicit database writes, never automatic startup/deployment steps. The unqualified `npm run seed` uses hosting/shell variables only; prefer named commands locally to avoid ambiguity.

Render services continue using `npm start`, without a profile argument. Hosted startup reads only service-provided variables, so no local file is required or loaded. Configure each service's database, unique session secret, actual HTTPS origin, `NODE_ENV=production`, secure cookie and proxy settings independently. CI tests use synthetic data and do not load these profiles. No secrets are added to GitHub or Render by this change.

## Variable reference

Required in each local API file: `MONGODB_URI` and `SESSION_SECRET` (unique random value, 32+ characters).

Local runtime settings: `NODE_ENV=development`, `PORT=4000`, `WEB_ORIGIN=http://localhost:5173`, `COOKIE_SECURE=false`, `TRUST_PROXY=false`.

Seeding only: `SEED_ADMIN_EMAIL`, `SEED_CLIENT_A_EMAIL`, `SEED_CLIENT_B_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_CLIENT_PASSWORD`. Passwords must meet the seed validation rules; never store values in documentation.

Optional invitation delivery: `DEV_ACTIVATION_LINKS` (local opt-in only), `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`. Hosted invitations require SMTP; development links are never enabled in production.

Frontend optional public build settings are `VITE_API_URL` (default `/api`) and `VITE_SOCKET_PATH` (default `/socket.io`). Neither requires a local frontend environment file. Hosting uses its own variables and production HTTPS/cookie settings; see `OPERATIONS.md`.
