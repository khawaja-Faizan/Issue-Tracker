# Zartash Secure Client Service Portal

JavaScript MERN monorepo with server-enforced organisation isolation. A responsive React/Vite/Ant Design workspace serves client and platform-admin journeys.

## Assessment repository

Repository: [khawaja-Faizan/zartash-portal](https://github.com/khawaja-Faizan/zartash-portal). The assessment branch is `staging-branch`. Reviewers need access to this private repository; account passwords and connection strings are supplied separately through a secure channel, never committed.

Start with the [submission package](docs/SUBMISSION_PACKAGE.md) for the six required deliverables and current evidence boundaries. The longer product PDF is supplementary; the assessment also requires a separate 1–2-page product/design note.

## Setup

Use Node.js 20.19+ (Node 22 recommended), npm 10+, and MongoDB Atlas. A local MongoDB **replica set** is also suitable; standalone MongoDB does not support the ticket/audit transactions.

```bash
git clone --branch staging-branch https://github.com/khawaja-Faizan/zartash-portal.git
cd zartash-portal
npm ci
```

Only two private local environment files are used: `apps/api/.env.development` and `apps/api/.env.staging`. Configure each once with its own Atlas URI and unique session secret using the [environment variable reference](docs/LOCAL_ENVIRONMENTS.md). Preserve existing private files and credentials; never commit them. The frontend uses its built-in `/api` default. `npm start` and `npm run seed` use hosting/shell variables directly.

Configure Atlas network access for your application host and use a least-privilege database user. Store the connection URI in `MONGODB_URI`; URL-encode special characters in URI credentials. Never print the URI or commit environment files.

| API variable           | Requirement                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `MONGODB_URI`          | Atlas URI including the application database; replica-set transactions required          |
| `SESSION_SECRET`       | Unique random secret, at least 32 characters                                             |
| `PORT`                 | API port; defaults to 4000                                                               |
| `WEB_ORIGIN`           | Exact frontend origin, without trailing slash or path; defaults to http://localhost:5173 |
| `NODE_ENV`             | `development` locally, `production` when deployed                                        |
| `COOKIE_SECURE`        | `false` for local HTTP; must be `true` in production                                     |
| `TRUST_PROXY`          | `true` only behind the trusted single reverse-proxy hop                                  |
| `SEED_ADMIN_PASSWORD`  | Required only for seeding; unique value, 12+ characters, at most 72 UTF-8 bytes          |
| `SEED_CLIENT_PASSWORD` | Required only for seeding; same constraints                                              |

Development seed emails default to `admin@zartash.demo`, `client.a@zartash.demo` and `client.b@zartash.demo`. Staging demo identities can be set explicitly through `SEED_ADMIN_EMAIL`, `SEED_CLIENT_A_EMAIL` and `SEED_CLIENT_B_EMAIL`; these settings do not rename existing users.

For local admin-created client invitations, either configure SMTP or explicitly opt into `DEV_ACTIVATION_LINKS=true`. This local-only mode lets an authenticated admin obtain a single-use activation link; it is forbidden in production. Public registration and sign-in do not require SMTP.

Frontend `VITE_API_URL` defaults to `/api`. Vite variables are public build-time settings: never put credentials in them.

```bash
# Writes synthetic demo records to the configured database; run deliberately.
npm run seed:development
npm run dev:development
```

Use `npm run dev:staging` to run the local frontend/API against the staging database instead. Stop the running pair before switching; both profiles use ports 5173/4000. `npm run dev` is an alias for development. Local staging still uses `NODE_ENV=development`, local HTTP cookie settings and `WEB_ORIGIN=http://localhost:5173`; the profile name chooses configuration, not the runtime security mode.

Private profile files stay on disk across branch switches. Selection is explicit through the command, independent of the branch; no Git hooks, credential copies between branches or automatic seeding are involved. Explicit profiles override matching shell variables and never fall back to `.env` when missing/incomplete. Frontend `/api` and `/socket.io` proxy to the selected local API, so no separate frontend secret files are necessary. Do not point local frontend `VITE_API_URL` at the hosted development API when using the local staging profile.

`npm run seed:staging` deliberately seeds the staging profile; it writes to the assessment database, so run only when intended. Neither local environment command seeds anything. On Render, continue using `npm start` with service-specific variables, `NODE_ENV=production` and HTTPS cookie settings. Hosted commands do not load local environment files; local profiles do not change Render or CI configuration. See [local environment profiles](docs/LOCAL_ENVIRONMENTS.md).

Frontend: http://localhost:5173. API: http://localhost:4000/api. Health: http://localhost:4000/api/health. Vite proxies `/api` to port 4000; update its target if changing the API port.

Seed accounts: `admin@zartash.demo`, `client.a@zartash.demo`, `client.b@zartash.demo`. Passwords come from the seed variables. Repeat seeding preserves existing passwords, roles, names, organisations and activation state. Changing seed variables does not reset existing passwords. The seed is intended for a demo database, runs sequentially, and can be rerun after a partial failure; it is not a production migration or a concurrent seeding tool.

## Structure and behavior

- `apps/api/src/app.js`: Express assembly, security headers, Mongo-backed HTTP-only sessions, CSRF checks and route mounting.
- `apps/api/src/routes/`: authentication, admin directories, ticket and dashboard endpoints.
- `apps/api/src/middleware/`: current-user loading and sanitized error responses.
- `apps/api/src/security.js`: strict input validation and server-side authorization/tenant scope.
- `apps/api/src/models.js`: Mongoose schemas and indexes.
- `apps/api/src/services/`: atomic ticket/audit changes and insert-only demo seeding.
- `apps/web/src/routes/`: central React Router DOM route tree, login route, authentication guard and role guard.
- `apps/web/src/auth/`: shared session provider and `useAuth` hook.
- `apps/web/src/layouts/PortalLayout.jsx`: authenticated shell with nested route outlets.
- `apps/web/src/api.js`: shared Axios instance for all HTTP calls, including session credentials and 401 handling.
- `apps/web/src/pages/`: dashboards, request listing, creation and detail.
- `apps/web/src/components/`: responsive shell, login, business selector, request table, charts and shared states.
- `apps/web/src/board/`: company-scoped status columns, cards, creation drawer and audited mutation transport.
- `apps/web/src/business/`: per-tab admin business context and scoped query URLs.
- `apps/web/src/design/`: shared Ant Design theme and page/metric/empty-state primitives.
- `apps/api/test/`, `apps/web/test/`: integration, configuration and DOM component tests.
- `docs/`: product scope, architectural decisions, operations and verification evidence.

Clients register a separate company workspace, create/view tickets and add public comments within their own organisation. Platform admins see all organisations and can assign active admins, change status and add public or internal notes. Only admins see internal notes. Statuses are `open`, `in_progress`, `resolved`, `closed`; any admin transition is allowed. Platform admins can provision companies with secure activation invitations and receive persisted real-time notifications for client tickets/comments. Password reset and general user administration remain outside scope. Both roles can attach supported files to requests and messages.

Tenant identity always comes from the current authenticated database user. Ticket creation/status/assignment and their audit entries commit together in a MongoDB transaction. Transaction retries preserve history for concurrent ticket changes. Sessions regenerate at login, expire after 12 hours, and recheck active users and roles on protected requests. The browser clears tenant caches when sessions expire or users sign out. Anonymous users are redirected to `/login`; successful login restores the requested path, query string and fragment. Authenticated visits to `/login` and unknown routes redirect to the overview. Client-only ticket creation has a dedicated role guard; API authorization remains authoritative.

## Checks

```bash
npm run format
npm run format:check
npm run lint
npm test
npm run build
```

API tests use a disposable local MongoDB replica set and synthetic credentials, independently of `.env` and Atlas. The first run may download a MongoDB binary; tests require permission to start local processes/listeners. Frontend tests use jsdom and mocked API responses; these do not replace a real-browser walkthrough. Build output is `apps/web/dist`.

GitHub Actions is configured to run `npm ci`, formatting, lint, build and both test suites, plus separate Docker-build and critical-workflow smoke jobs. The lockfile is included for reproducible installs. A workflow definition is not proof of a successful remote run; record the actual Actions result for the submitted commit.

For a hosted same-origin deployment, run `npm ci && npm run build` during build, then `npm start`. With `NODE_ENV=production`, Express serves the built frontend, `/api` and `/socket.io` from the same service. Hosting supplies the production variables; no local environment files are loaded by `npm start`.

## Deployment and remaining work

Use a same-origin HTTPS reverse proxy for the frontend and `/api`. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, and an exact HTTPS `WEB_ORIGIN`. Set `TRUST_PROXY=true` only when the single-hop proxy topology is controlled; a different topology needs explicit configuration review. MongoDB must allow transactions and session TTL indexes.

The CSRF policy combines exact Origin checks, JSON-only writes, Fetch Metadata rejection and SameSite=Lax cookies. It targets same-origin browser deployment; alternative cross-origin/cookie arrangements require review and potentially synchronizer tokens. Login limits are per process and IP, counting failed attempts; multiple instances need a shared limiter or ingress protection.

Chrome desktop and 390px mobile workflows have been verified against disposable data. Remaining verification includes broader cross-browser/assistive-technology review, HTTPS staging acceptance, monitoring and the GitHub CI result for the final submitted commit. A development backup was restored into an isolated Atlas database with collection counts and parent links verified; application login and attachment-opening checks on the restored copy remain pending. See [restore evidence](docs/RESTORE_EVIDENCE.md). Seeding any existing Atlas database requires deliberate authorization. The frontend build currently emits a large-chunk advisory; optimize bundles when performance requirements are defined. Startup and request errors intentionally suppress raw driver messages to avoid leaking credentials; production diagnostics need a reviewed redacted logger.

Read [verification evidence](docs/VERIFICATION.md), [architecture](docs/ARCHITECTURE.md), [operations](docs/OPERATIONS.md) and [product scope](docs/PRODUCT.md).

## Confidentiality and ownership

Confirm repository access, confidentiality, permitted use and IP transfer with Zartash before sharing source or granting access. Git history contains implementation, CI, deployment troubleshooting and feature commits. Environment files, private backup configuration and database archives must remain untracked; do not grant repository access to secrets through a forced add. A check of known sensitive paths is not a complete credential audit.

## Workspace design and business filtering

The portal uses an ink/teal design with a responsive navigation drawer, profile menu, contextual request tables and dashboard charts. The client dashboard stays within the authenticated company. Admins choose **All Clients** or a database organisation in the header. The choice persists across navigation/reloads in per-tab session storage, is cleared on identity changes, and resets queue filters when changed. Business-specific queries use separate cache keys and never reuse a previous company's placeholder data.

The request queue supports server-side title/reference search, status/priority filters, admin assignee filters, sorting and 20-row pagination. Search accepts literal title text, the full MongoDB ID, or the displayed `ZT-` reference suffix. Short references are navigation aids, not guaranteed globally unique identifiers; search can return more than one matching suffix. Priority sorting follows urgent → high → medium → low. Title sorting is A–Z. The company selector applies to both lists and dashboard aggregations; direct ticket detail URLs remain available to authorized platform admins across businesses.

Dashboard charts use real `byStatus`, `byPriority` and admin-only `byBusiness` counts. Lightweight SVG/CSS charts retain textual labels/counts without an additional chart library. They show empty states when there is no data. No response-time, SLA, trend or notification data is invented.

Read [the UX audit and plan](docs/UI_UX_AUDIT.md) and [the design system](docs/DESIGN_SYSTEM.md). For the final verification record and remaining deployment limits, see [verification](docs/VERIFICATION.md).

## Registration, company invitations and notifications

- `/register` creates a separate company and its initial client account; `/activate` accepts a single-use invitation. Email ownership is explicitly unverified.
- Platform admins have a Clients page with search, client/ticket counts, creation and pending invitation resend. Existing accounts/passwords are preserved.
- Admins receive persisted notifications for client tickets and public comments. Clients receive notifications for admin-created requests, public admin replies and status changes; internal activity never notifies clients. The header bell shows unread counts, supports individual/all reads and navigates to the matching ticket. Offline notifications return after login; repeated socket hints do not append duplicates.
- Socket.IO shares the existing session and revalidates the active user’s identity, role and company membership before notification delivery. The same Node HTTP server serves `/api` and `/socket.io`; the Vite proxy includes WebSocket support. Production must proxy both paths.
- Clients can comment only on their company's tickets. Internal notes remain admin-only. Conversations display author roles and timestamps, while status/assignment activity remains in the history.

For local invitation testing, explicitly set `DEV_ACTIVATION_LINKS=true` in your API environment and restart the API. This exposes single-use links only to authenticated admins in development and is never honored in production. For production invitations configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, optional `SMTP_USER`/`SMTP_PASSWORD`, `MAIL_FROM`, and an HTTPS `WEB_ORIGIN`. With no delivery configuration, admin company creation returns 503 before writing records. Existing environment files were not changed. `VITE_SOCKET_PATH` defaults to `/socket.io`.

Read [account policies, API endpoints, socket events, indexes and deployment trade-offs](docs/ACCOUNTS_NOTIFICATIONS.md). Real SMTP delivery and deployed socket/proxy behavior require environment verification. Tests use fake delivery and disposable MongoDB; no customer emails or live Atlas seed data are generated.

## Admin terminology

The admin interface calls customer organisations **Clients** and their individual accounts **Users**. Navigation, creation/invitation messages, the client context selector and dashboard/table labels follow this convention. Public registration retains “Company name”. The existing `/companies` page/API paths, `companyName` payload field, organisation models, saved records and tenant authorization remain compatible; this is a display terminology change.

## CI critical-workflow checks

GitHub Actions includes a separate **Login, ticket and company smoke tests** job on every push and pull request. Run the same checks locally with:

```bash
npm run test:smoke
```

The three API integration checks verify:

- Successful admin/client login, an HTTP-only session cookie and identity restored on the next request.
- Successful ticket creation, persisted company/creator ownership, initial activity, an admin notification and retrieval through the API. “Job creation” refers to ticket creation in this portal.
- Successful admin company/client creation, a pending initial client account, an activation record, invitation handoff and updated company/business-selector directories.

The suite runs the real Express routes and Mongoose operations against a disposable MongoDB replica set. It injects a fake invitation sender, never sends real email and never uses the configured Atlas database. No GitHub database or email secrets are required. These tests also run as part of `npm test`; the dedicated job provides a separately visible check. They verify API workflows, not browser interaction or a deployed environment. Existing authorization, tenant-isolation and validation tests remain in the full test suite.

## Appearance

Open **Profile menu → Settings → Theme** to choose **Olive**, **Classic** (blue and white), or **Dark**. Preview a theme in the sample workspace, then select **Apply theme** to save it, or **Cancel** to keep your current choice. Public login/account screens retain an immediate Appearance selector. Applied preferences persist across refresh/logout in this browser and synchronize between tabs. Olive is the default. Appearance does not change your account, client context or permissions. Reduced-motion preferences are respected in every theme.

See [theme configuration and verification](docs/THEMES.md) for token locations, preference behavior and focused tests.

## Client request boards and sidebar

Admins open a client in **Clients** to view its status board. Create requests on behalf of that client, drag a grip between columns or use **Move to**, assign/unassign active administrators and open full request details. Each column has server-side paging and a Load more action. **Archive request** reversibly removes a card from the active board; **Archived requests** offers Restore. Client lists/history and dashboard totals retain archived requests; no records are deleted.

The header can close/reopen the desktop sidebar and remembers the choice in this browser. Mobile retains its navigation drawer. Read [board authorization, APIs, archive policy and limitations](docs/CLIENT_BOARD.md).

## Request and message attachments

Both roles can attach up to **3 files per request or message**: JPEG/PNG/WebP images (5 MiB each), PDF/TXT documents or MP4/WebM videos (10 MiB each). Authorized users view images/videos or download documents from request details. Internal-note attachments remain admin-only. Files are stored privately in MongoDB in the parent transaction; existing images remain compatible. No new environment variables are needed. See [upload limits, storage and permission checks](docs/REQUEST_IMAGES.md).

## Environment-specific demo emails

Set optional `SEED_ADMIN_EMAIL`, `SEED_CLIENT_A_EMAIL` and `SEED_CLIENT_B_EMAIL` in the environment where you deliberately run the seed command. Omit them to retain the default development demo emails. Seed passwords still come from `SEED_ADMIN_PASSWORD` and `SEED_CLIENT_PASSWORD`. Emails are normalized and must be valid and distinct before any records are written.

For staging, configure these values in the staging host's environment and verify `MONGODB_URI` selects the staging database before `npm run seed`. Seeding is insert-only: changing an email adds a missing account, preserves older accounts, and does not rename users or reset passwords. Do not seed automatically during application startup or deployment.
