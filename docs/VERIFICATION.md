# Cleanup and verification — 2026-11-12

## Scope and environment

Inspected `AGENTS.md`, `README.md`, all documentation, workspace manifests, frontend/backend sources, schemas, seed script, CI and environment variable names. Implementation was authorized by the subsequent phased cleanup request. JavaScript MERN architecture, collection layout, business scope and the existing Ant Design layout were preserved.

Node.js v20.19.6 and npm 10.8.2 were available. Missing formatting/frontend test dependencies were installed. A lockfile was generated and maintained. This workspace has no `.git` directory: tracked-file status, commit history, existing secret history and hosted CI execution cannot be verified.

API and frontend environment files exist. Their variable names match their examples, all required values are present, the session secret meets the minimum length, seed passwords meet the minimum length, and no example secret/password placeholders were detected. Values were never displayed. Existing `.env` files were preserved. These checks establish configuration presence, not credential entropy or permission to seed.

## Functional and security fixes

- Ticket creation, status and assignment now commit their activity entry in the same transaction. Injected audit failures roll back ticket writes. Concurrent status changes retry against the current ticket and preserve actual transitions. Repeated identical status/assignment requests do not create duplicate activities.
- Client tenant membership is required in the user schema and missing membership fails closed in API scope construction. Company-scoped listing, direct IDs, dashboards and query-parameter forgery are covered. Internal notes remain server-filtered.
- Session identity is reloaded from active database users. Login rotates its ID; logout destroys the stored session. Responses carry `Cache-Control: no-store`.
- CSRF checks enforce exact trusted origins, JSON write requests and rejection of cross-site Fetch Metadata. SameSite=Lax/HTTP-only cookies and the existing CORS/header controls remain. Failed login attempts are throttled per IP; successful logins no longer exhaust the failure budget. Each application instance owns its limiter, avoiding cross-test counter leakage.
- Raw driver/parser errors and request URLs/bodies are excluded from logs. Malformed JSON and oversized bodies receive sanitized 400/413 errors. Startup validates required settings and production HTTPS/cookies; shutdown drains HTTP before closing database clients.
- Seed account writes use insert-only updates, preserving existing credentials, roles and activation state. Seed passwords reject placeholders and bcrypt-truncated inputs. Existing demo identities with incompatible roles/tenants are rejected before sample ticket creation.
- Frontend cache invalidation now includes recent requests and dashboards. Session cleanup cancels pending requests and removes tenant caches while retaining the active session observer; destroying that observer previously left the signed-in screen stale.
- Failed logout retains the signed-in screen and shows the failure. Session lookup failures and recent-ticket/assignee errors are surfaced. Pending status/assignment controls are disabled.

## Files changed and reasons

| Paths                                                                               | Changes                                                                                                                                                        |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`, workspace `package.json` files, `package-lock.json`                 | Formatting/test commands, Node requirements, reproducible dependencies; patched Vitest, Zod and React Router; removed unused cookie-parser/morgan dependencies |
| `.prettierrc.json`, `.prettierignore`, `.github/workflows/ci.yml`                   | Consistent formatting, private/generated-file exclusions and CI formatting check                                                                               |
| `apps/api/src/app.js`                                                               | Focused Express assembly and security/session configuration                                                                                                    |
| `apps/api/src/routes/{auth,admin,tickets}.js`                                       | Extracted authentication, directories, tickets and dashboard HTTP handlers                                                                                     |
| `apps/api/src/middleware/{session,errors}.js`                                       | Current-user loading and sanitized HTTP errors                                                                                                                 |
| `apps/api/src/security.js`, `models.js`, `config.js`, `server.js`                   | Fail-closed tenant scopes, CSRF/input/schema validation, startup checks and graceful shutdown                                                                  |
| `apps/api/src/services/{tickets,seed}.js`, `scripts/seed.js`                        | Transactional audit writes and credential-preserving synthetic seeding                                                                                         |
| `apps/api/test/{portal,config}.test.js`                                             | Integration/security/seed/concurrency/rollback tests and configuration checks                                                                                  |
| `apps/api/.env.example`                                                             | Blank secret/password placeholders and replica-set local URI example                                                                                           |
| `apps/web/src/App.jsx`, `api.js`, `session.js`                                      | Protected flow, session cleanup, request cancellation and error handling                                                                                       |
| `apps/web/src/components/{Login,Shell,TicketTable,shared}.jsx`                      | Focused reusable components extracted from App                                                                                                                 |
| `apps/web/src/pages/{Dashboard,Tickets,NewTicket,TicketDetail}.jsx`                 | Existing pages extracted with cache/loading/error fixes                                                                                                        |
| `apps/web/test/{portal.test.jsx,setup.js}`, `vitest.config.js`, `eslint.config.js`  | DOM regression coverage and React Hooks linting                                                                                                                |
| `README.md`, `AGENTS.md`, `docs/{ARCHITECTURE,OPERATIONS,DELIVERY,VERIFICATION}.md` | Accurate setup, architecture decisions, conventions, verification and deployment limits                                                                        |
| Remaining JS/JSX/CSS/HTML/config/docs files                                         | Prettier formatting only, including `main.jsx`, `style.css`, Vite/API test configs, API ESLint config and existing product/roadmap/delivery-plan docs          |

Comments/JSDoc explain tenant authorization, session rotation/revocation, internal visibility, compound indexes, transaction retries, safe logging, seed preservation and cache cleanup. No UI redesign or TypeScript was introduced.

## Executed verification

- `npm run format:check`: passed.
- `npm run lint`: passed across API and frontend, including test files.
- `npm test`: passed, 32 tests total: 21 API/configuration and 11 frontend tests.
- `npm run build`: passed. Vite reports the existing large-chunk advisory; main JavaScript is approximately 1.15 MB (366 KB gzip).
- `npm audit --json`: zero reported vulnerabilities after dependency updates. This is advisory metadata at verification time, not a guarantee of security.
- Real Atlas connection and database ping: passed with automatic collection/index creation disabled. No customer records were queried, no seed was run, and no application writes were performed on Atlas.
- Disposable MongoDB replica-set integration: verifies login/logout, role restrictions, tenant isolation, internal visibility, assignment/status/notes, dashboard/listing/pagination, persisted data, invalid requests, throttling, revocation, atomic rollback, concurrency and repeatable seed credential preservation.
- Disposable startup smoke: real seed command and API process start, health, Vite startup/module compilation/history fallback, proxy login, seeded ticket retrieval, logout and graceful API shutdown passed. All spawned processes and the disposable database were stopped.
- Invalid startup configuration smoke: rejected before connection, returned exit code 1 and sanitized output.

Sandbox restrictions initially blocked Atlas DNS access and local MongoDB listeners. Retrying the authorized checks with network/listener permissions succeeded. Baseline API tests then exposed shared limiter failures; those were fixed. Frontend testing exposed the cache observer bug; it was fixed. Ant Design DOM tests use a five-second asynchronous wait budget for layout effects.

Frontend tests run in jsdom with mocked API responses. Startup/proxy checks use real HTTP but do not render a browser. No real-browser/mobile or deployed HTTPS walkthrough is claimed.

## Top five remaining risks and next steps

1. **Deployment topology:** validate exact HTTPS origin, cookie delivery, proxy trust and production history fallback in staging. Cross-origin deployments need a fresh CORS/CSRF/cookie review.
2. **Live database verification:** Atlas ping proves connectivity only. Obtain explicit approval before demo seeding or other live writes; verify transaction/session privileges in that environment. No secrets are currently missing.
3. **Operational readiness:** hosting, alerting, redacted production diagnostics and a demonstrated backup restore are still pending. `RESTORE_EVIDENCE.md` remains unperformed.
4. **Browser and performance coverage:** perform real-browser/mobile flows, including session expiry and direct URLs. Address the bundle-size advisory once performance targets are defined.
5. **Delivery and scaling:** initialize/reconnect Git carefully, verify ignored secrets before committing, run CI on the hosted repository, and provide shared/edge login throttling before multiple API instances. Account provisioning/reset remains outside the current MVP.

Configured Atlas seed status: **not executed**. Synthetic seeding and repeat preservation: **verified only on disposable MongoDB**. No credentials were overwritten and no destructive live database operation was performed.

## Routing and Axios follow-up

Routing now uses a dedicated React Router DOM tree in `apps/web/src/routes/AppRoutes.jsx`, with `ProtectedRoute`, `RoleRoute` and `LoginRoute`. Session state moved to `auth/AuthProvider.jsx`/`useAuth`; the authenticated shell moved to `layouts/PortalLayout.jsx` with `Outlet`. `App.jsx` only composes the provider and route tree, and `main.jsx` retains the single browser router.

The dedicated `/login` route restores protected ticket paths, query strings and fragments after sign-in. A single declarative redirect prevents competing navigation during session updates. Anonymous requests, client-only creation, authenticated login visits and unknown URLs have regression coverage. Frontend role guards supplement the existing server authorization.

HTTP transport continues to use the shared Axios client (`apps/web/src/api.js`) throughout the frontend. Added adapter-based tests verify the configured base URL, JSON headers, session credentials and 401 handling without issuing network requests. React Query continues to manage cached server state.

Changed files: `App.jsx`; new `auth/{AuthContext.js,AuthProvider.jsx,useAuth.js}`, `routes/{AppRoutes,ProtectedRoute,RoleRoute,LoginRoute}.jsx`, and `layouts/PortalLayout.jsx`; expanded `test/portal.test.jsx`; new `test/api.test.js`; updated README, AGENTS and architecture/verification documentation. No backend or environment-file changes were needed for this follow-up.

Follow-up verification: formatting, lint and production build passed; `npm test` passed all **38 tests** (21 API/configuration and 17 frontend). The existing Vite large-chunk advisory remains.

## Code-comment follow-up

Expanded comments/JSDoc across 18 API/frontend source files, including security, session middleware, ticket/auth routes, Express assembly, models, transactional ticket services, App, Axios, authentication state, route guards, dashboard and ticket pages. Comments explain the source of trusted identity, company-scoped query filters, direct-URL checks, count isolation, internal-note exclusion, middleware ordering, cookie/session lifecycle, transaction retry constraints, route redirects and cache invalidation.

The comments distinguish same-company ticket sharing from cross-company isolation and explain that frontend guards do not replace API authorization. Existing CSRF comments now accurately describe JSON enforcement on all write requests. No executable behavior or configuration changed: a parsed syntax-tree comparison of all 18 files confirmed that differences are limited to comments/formatting. Existing regression tests are used instead of adding tests for prose.

Comment-update verification: formatting, lint and production build passed; all 38 existing tests passed (21 API/configuration and 17 frontend). The unchanged bundle-size advisory remains.

## Product-design implementation

Implemented the audit/plan in `UI_UX_AUDIT.md` and the token/component system in `DESIGN_SYSTEM.md`. Redesigned login, navigation, client/admin dashboards, request queues, creation and detail/activity pages. Added `design/{theme.js,DesignProvider.jsx,primitives.jsx}`, `business/{BusinessContext.js,BusinessProvider.jsx,useBusiness.js}`, `components/{BusinessSelector,DashboardCharts}.jsx` and the validated backend query service `services/ticketQueries.js`. Updated the existing pages/components, session context reset, API ticket/dashboard routes, regression tests, README and architectural/contributor conventions.

Backend additions preserve existing endpoint response fields and write behavior. Optional admin organisation/assignee filters are validated; client versions are discarded before tenant scope is constructed. Search, status/priority filters, sorting and pagination run on the server. Dashboard facets apply company scope before grouping and expose business names/counts only to admins. The charts use actual API data and include text equivalents; no chart/animation runtime dependency was added.

Browser verification uses installed Chrome through a temporary Playwright tool outside the application dependencies, a local Vite/API preview and an isolated synthetic MongoDB replica set. It never uses the configured Atlas database. The initial local MongoDB startup timed out; the disposable preview subsequently started with a longer launch allowance. Real-browser checks found and fixed a reduced-motion Ant Design popup state issue and a search-debounce pagination reset. Accessible names were made explicit on icon-bearing submission buttons. The preview is stopped after verification.

Known limits: production HTTPS/cookie topology, live Atlas write privileges and real backup restoration are still unverified. Formal screen-reader/assistive-technology review is pending; browser checks cover keyboard-enabled controls, reduced-motion behavior, responsive rendering and overflow. Literal substring/ObjectId suffix search and deep offset pagination should be revisited for large datasets. Short displayed references can collide, so detail routes still use full MongoDB IDs. The existing bundle-size advisory remains; route/vendor bundle optimization is future performance work. Business context is per tab rather than shareable in the URL, and direct admin ticket links retain their existing cross-business authorization.

Chrome workflow verification passed for real dashboard totals; business selection, scoped charts and cross-page persistence; reference search; empty-filter states and filter reset; server pagination; admin status/assignment/public/internal activity; client public-only history and read-only controls; forged client organisation queries; request creation; desktop and 390px mobile layouts; navigation drawer, profile sign-out, mobile business switching and reduced-motion controls. No browser page errors were observed and checked pages had no horizontal overflow. The screenshots in `docs/screenshots/` contain disposable synthetic data only; counts reflect the database at each capture, not production metrics.

Browser evidence: [admin overview](screenshots/admin-overview.png), [admin queue](screenshots/admin-queue.png), [admin detail](screenshots/admin-detail.png), [client overview](screenshots/client-overview.png), [request form](screenshots/create-request.png), [mobile client queue](screenshots/client-queue-mobile.png), [mobile business context](screenshots/admin-business-mobile.png).

Final product-design checks: `npm run format:check`, `npm run lint` and `npm run build` passed. `npm test` passed all **49 tests**: 26 API/configuration and 23 frontend tests. The frontend DOM suites run sequentially to reduce memory contention, with an eight-second asynchronous DOM wait for Ant Design layout work. The large-chunk build advisory remains (about 1.18 MB JavaScript / 378 KB gzip). The task-owned API/Vite preview and disposable MongoDB replica set were shut down successfully. No live Atlas data was seeded or modified.

## Accounts, conversations and persisted notifications

Implemented the stages in `ACCOUNT_NOTIFICATIONS_PLAN.md`. The complete policy, API/event contracts, indexes and configuration requirements are in `ACCOUNTS_NOTIFICATIONS.md`. The established JavaScript MERN architecture, session cookies, tenant scope, design tokens and admin-only internal notes remain in place.

Changed/added backend files: `models.js` (normalized company key, account flags, activity role snapshots, Notification and AccountActivation), `app.js`/`server.js` (shared session middleware and HTTP/Socket.IO lifecycle), `routes/{auth,companies,notifications,tickets}.js`, `services/{accounts,activationDelivery,comments,notifications,tickets,seed}.js`, `realtime/notifications.js`, `security.js` and API tests. Company-route guards are endpoint-scoped; integration testing caught an initial middleware placement that intercepted client ticket routes, and the regression suite verified its correction.

Changed/added frontend files: `pages/{Register,ActivateAccount,Companies,TicketDetail}.jsx`, `components/{AccountForm,AccountLayout,Login,Shell}.jsx`, `notifications/NotificationBell.jsx`, route configuration/LoginRoute, Vite socket proxy configuration, CSS and frontend tests. Notification events invalidate persisted query data and affected conversations, not append duplicate payloads. Existing API/UI regression tests remain, and jsdom test cleanup clears per-test query caches and singleton messages; component tests disable animation while real-browser checks exercise the actual design provider.

Dependency manifests/lockfile add Socket.IO, its browser/test client and Nodemailer. `.env.example` files list SMTP/dev-invitation/socket-path settings; existing `.env` credentials were preserved. README, AGENTS, product/operations notes and architectural decisions document the new authorized scope and trade-offs.

Chrome end-to-end verification passed for offline unread recovery and mark-all-read; an actual WebSocket notification frame after a client-created ticket; clicking the notification into the correct full ticket ID; client comments refreshing the connected admin's conversation; company creation and refreshed business selection; development invitation activation at 390px and subsequent client-only login; public self-registration and login; and no browser page errors. Screenshots use disposable synthetic data only: [notification drawer](screenshots/notifications.png), [conversation](screenshots/conversation.png), [registration](screenshots/registration.png). Activation links/tokens were not captured in screenshots.

No real SMTP messages were sent. Invitation tests inject fake delivery and browser verification uses explicitly enabled development links on an isolated replica set. No production email-ownership verification is claimed, no existing passwords were reset and no live customer provisioning/seed/migration was run. Production SMTP delivery, HTTPS socket/proxy topology, multi-node adapters, notification retention and durable mail/outbox retries remain deployment work.

Final account/notification verification: `npm test` passed **78 tests** (46 API/configuration/socket and 32 frontend), including existing workflows plus registration validation/duplicates/role injection/concurrent writes, activation replay/expiry/rotation/delivery failure, disabled-account safeguards, client comment isolation, internal-note privacy, notification ownership/read state/persistence/rollback, socket authentication/Origin/reconnect/logout/revocation, form navigation, selector refresh and duplicate-resistant notification UI. `npm run format:check`, `npm run lint` and `npm run build` passed. `npm audit` reported zero advisories for the installed dependency tree. The build retains its large-chunk advisory (about 1.26 MB JavaScript / 402 KB gzip). The task-owned disposable preview and database were stopped after browser verification. Live SMTP delivery and production hosting remain unverified.

## Admin client terminology

Updated admin navigation/breadcrumbs, the management page and invitation feedback, context selector, dashboard chart/captions and request metadata/table labels to Client/Clients. Account counts are labelled Users to avoid confusing client organisations with individual accounts. Admin contact forms use Client name while public registration retains Company name. Tests assert both vocabularies and retain the existing company-shaped API payload/cache keys. No database names, records, API routes, authentication or authorization rules were changed.

## CI critical-workflow smoke checks — 17 November 2026

Added `apps/api/test/smoke.test.js`, the root/API `test:smoke` commands and a separate GitHub Actions job named **Login, ticket and company smoke tests**. The three explicit checks cover successful admin/client login with restored sessions; ticket persistence, ownership, initial history, notification and retrieval; and admin company provisioning with a pending client, activation record, fake invitation handoff and refreshed directories. Tests use disposable MongoDB and synthetic data, with no Atlas writes or real email delivery. README and AGENTS document the command and verification boundaries.

Executed locally: `npm run test:smoke` passed all **3** checks; the full API suite passed **53** tests. Formatting, lint and production build passed. The existing large JavaScript chunk advisory remains. The full `npm test` command passed **89 tests**: 53 API and 36 frontend. The new GitHub job has not been pushed or observed running remotely; no browser/deployed verification is claimed for this CI change.

## Settings and three appearance themes — 17 November 2026

Completed Olive, Classic (blue/white) and Dark appearance across custom surfaces, charts and Ant Design controls. Signed-in controls now live in **Profile menu → Settings → Appearance**, with section navigation on the left and three candidate palettes plus an isolated workspace preview. Preview selection does not change the live page or storage. Apply saves the browser preference; Cancel restores the current choice. Public Login/Register/Activate pages retain the immediate selector. No account-settings API or database migration was introduced.

Changed `Settings.jsx`, `Shell.jsx`, `AppRoutes.jsx`, the design provider/palettes/selector, semantic/responsive CSS, appearance/settings/route tests, README, AGENTS, design guidance and ADR-014. The provider synchronizes safe browser-local preferences across tabs, restores initial colors before paint and honors reduced motion. Static success/error messages receive the selected library theme. Improved table headers, empty states, placeholders, character counts and dark notification badge contrast. Narrow breadcrumb truncation keeps profile controls reachable, mobile public forms reserve space for appearance, and charts stack at 320px.

Executed locally: **101 automated tests passed** (53 API and 48 frontend), including draft isolation, apply/persistence, cancellation, profile navigation, authenticated admin/client Settings access, anonymous redirects and bootstrap/storage behavior. `npm run lint`, `npm run format:check` and the production build passed. The existing large-bundle advisory remains (about 1.27 MB JavaScript / 405 KB gzip).

Chrome verification used the production frontend build served by the existing Express app against a disposable MongoDB replica set with synthetic accounts. **71 browser checkpoints passed with no page errors or horizontal overflow**, covering three palettes; public account screens at 320/390px; Settings previews/apply/cancel; dashboards, queues, client management and conversations; admin/client mobile journeys; navigation drawer; refresh/logout/tab synchronization; a themed success message; and admin layouts at 320/390/768/1024/1440px. Client conversations continued to exclude internal notes. Sampled visible text contrast checks on Login/Register, dashboards, queues, Clients, Settings and ticket details returned no findings after fixes; this is not a complete WCAG or assistive-technology certification.

Screenshots contain synthetic data only: [Olive Settings](screenshots/settings-olive.png), [Classic Settings](screenshots/settings-classic.png), [Dark Settings](screenshots/settings-dark.png), [320px Settings](screenshots/settings-mobile.png). No Atlas/customer data, credentials, seed passwords or real email delivery were used. Cross-browser/accessibility review, deployed HTTPS behavior and a GitHub CI run for these changes remain unverified.

## Client boards, sidebar visibility and Theme naming — 17 November 2026

Added desktop Close sidebar/Open sidebar controls with browser-local persistence and retained the mobile navigation drawer. Renamed the Settings section/navigation label to Theme while preserving palette previews, Apply/Cancel and the stored preference. Client directory links and new-client workspace actions now open the protected `/companies/:companyId/board` route.

The admin board shows status columns with paginated cards, native desktop grip dragging, an equivalent Move to selector, creation on behalf of the URL client, active-admin assignment/unassignment, archive confirmation and a separate restore view. Columns scroll independently and retain their status headings. Board requests use Axios and company/status/archive-scoped React Query keys. Header client changes navigate to the corresponding board; All Clients returns to the overview. Existing client notifications invalidate boards and related counts.

Backend additions: `routes/board.js`, scoped transaction support and admin creation/archive helpers in `services/tickets.js`, nullable assignment validation, ticket archive metadata/index and archive/restore activity types. Every board mutation matches both organisation and ticket IDs in the transaction. Original client creation remains session-scoped; clients cannot call any board API. Archive/restore preserves client lists, detail visibility, conversations and dashboard totals; no deletion or destructive company management was introduced.

Frontend additions: `pages/ClientBoard.jsx`, `board/{BoardCard,BoardColumn,CreateBoardTicket,useBoardActions}`, routing/client-directory/header integration and responsive/theme-aware CSS. Updated sidebar/Settings tests, added board DOM coverage and extended API integration coverage. Policies and design decisions are documented in `CLIENT_BOARD.md`, ADR-015, README, AGENTS and theme/design guidance.

Executed final checks: `npm test` passed **118 tests** (**61 API, 57 frontend**). `npm run lint` and `npm run build` passed. The existing large-chunk advisory remains (about 1.30 MB JavaScript / 413 KB gzip). Initial DOM checks caught ambiguous icon-button labels and an incorrect new test expectation for the existing role redirect; these were corrected and both targeted suites and the complete regression suite passed afterward.

Chrome passed **18 end-to-end checkpoints**, with no page errors, against the built frontend/Express API and a disposable MongoDB replica set. Covered sidebar close/reload/reopen; directory-to-board navigation; four columns and loading older cards; admin creation with server-derived company/creator ownership; a real native drag/status update; assignment and clearing; archive confirmation/filter/restore; non-drag status movement; wrong-company mutation rejection; Olive/Classic/Dark boards; 320/390/768px layouts with contained board scrolling; mobile drawer access; header client switching/All Clients; persisted full audit history; client role redirects and cross-company API/detail rejection. Settings heading/navigation were verified as Theme and preview selection remained isolated until Apply.

Synthetic evidence: [Olive board](screenshots/client-board-olive.png), [Classic board](screenshots/client-board-classic.png), [Dark board](screenshots/client-board-dark.png), [mobile board](screenshots/client-board-mobile.png). No Atlas/customer data, credentials, seed values or SMTP delivery were used or changed. Native touch dragging, multi-admin socket broadcasts of status changes, cross-browser/assistive-technology review, production index rollout and deployed HTTPS/CI verification remain outside this local verification. Keyboard/touch status controls and 30-second board polling provide the documented alternatives.

## Request image attachments — 17 November 2026

Added a shared image picker to client and admin-board request creation, compatible JSON/multipart Axios transport, and authenticated thumbnails/full-size previews in request details. Multer bounds multipart uploads; Sharp validates/normalizes raster pixels, strips metadata and caps stored output. New separate `TicketImage` documents commit with the ticket/activity transaction and are read only after parent-ticket/company authorization. Multipart creation requires an exact trusted Origin; other write routes retain JSON-only CSRF policy. Image bytes never appear in ticket JSON or public static storage. README, AGENTS and `REQUEST_IMAGES.md` document storage, limits and deployment trade-offs. The lockfile includes Multer and Sharp; npm installation reported zero dependency advisories.

Executed only focused attachment suites: **5 API tests and 3 frontend tests passed**, using disposable MongoDB and synthetic files. Covered three-image upload, normalized WebP reads and metadata stripping, admin/own-company access, cross-company/anonymous/wrong-ticket rejection, invalid/spoofed/oversized/excess files, trusted-Origin and strict tenant validation, board upload and JSON compatibility, transaction rollback, picker/removal, multipart construction and authenticated blob cleanup. The first multi-image test caught Mongoose's ordered-insert requirement for multiple documents in a transaction; corrected with ordered writes and the focused API suite passed afterward. Lint and changed-source formatting checks passed.

Following the owner's preference to avoid costly repeat checks, the full regression suite, production build, Docker build and real-browser walkthrough were not rerun for this increment. Those remain release checks. Existing credentials, Atlas/customer data and seed values were not read or modified; no new storage account or environment setting is required.

## Configurable seed identities — 17 November 2026

Added optional `SEED_ADMIN_EMAIL`, `SEED_CLIENT_A_EMAIL` and `SEED_CLIENT_B_EMAIL` to seed configuration, retaining existing development defaults. Emails normalize and validate as distinct before writes; insert-only seeding preserves existing identities/passwords and never renames accounts. Updated the example environment, CLI feedback, README and AGENTS. No actual environment file or Atlas records were changed.

Executed only the focused seed tests: **3 passed, 31 unrelated tests skipped**. Changed-source ESLint and formatting passed. The full suite/build were not rerun; staging/development seeding was not performed.

## Hosted startup diagnostic improvement — 17 November 2026

A supplied Render log confirmed a successful build and an API startup failure, but the original generic message could not identify its cause. Added stage-specific sanitized startup diagnostics and safe configuration errors, including malformed WEB_ORIGIN handling. Raw driver messages/causes/connection strings are omitted. No credentials, environment files or database records were changed, and the remote failure is not claimed fixed.

Executed only configuration/diagnostic checks: **5 tests passed**, covering valid development/HTTPS settings, safe invalid-setting instructions and redaction of driver failures. Changed-source ESLint/formatting passed. Full regression/build were not rerun. The diagnostic change still needs publishing to the affected hosting branch and remote verification.

## Shared attachments, client notifications and board filters — 18 November 2026

Both roles now attach supported images, PDF/TXT and MP4/WebM to new requests and public messages. Admin internal-note attachments inherit note visibility on metadata and binary reads. Legacy image documents/URLs remain compatible; no live migration/backfill was performed. Added client recipient notifications for admin-created requests, public admin replies and status changes, with current-company API scope and session/role/company socket revalidation. The notification list scrolls independently. Added server-scoped search/priority/assignee filters and status-column selection to admin client boards.

Executed checks:

- `npm run lint`: passed for both workspaces. Subsequent test-only edits also passed targeted ESLint.
- `npm run format:check`: passed; final documentation/source formatting checked again at handover.
- `npm test`: the sandbox initially blocked local listeners; rerunning with listener access passed all **74 backend tests**. The frontend run passed **62/63**, with one new test using an ambiguous Ant Design label selector. Corrected it to select the combobox role; focused recheck passed that test plus the updated client notification navigation/scroll-region test (**2 passed, 13 unrelated tests skipped**). No application-code failure remained from the regression run.
- `npm run build`: production build passed. Existing large-chunk advisory remains (approximately 1.35 MB JavaScript / 429 KB gzip).
- Headless Chrome with the built frontend and synthetic intercepted API responses confirmed client message file selection/removal control, the client notification bell, actual independent notification scrolling at 1280px and 390px, and company-scoped admin board search requests. This is UI fixture verification, not deployed end-to-end or video playback verification.

API tests cover both-role public uploads, hidden internal attachment metadata and bytes, cross-company binary/upload rejection, spoofed content, transaction rollback, public-only client notifications, read ownership, offline persistence and company-transfer socket revocation. Synthetic MP4 signatures test MIME detection, not encoding/playback. Browser codecs, real PDF/video downloads, reverse-proxy upload limits, real deployed socket reconnects and multi-instance behavior still need deployment verification.

Added `file-type` for signature detection. Installation reported **five high-severity audit findings** in the existing picomatch/tinyglobby/fdir/Vite/Vitest development tooling chain; the attempted compatible picomatch update did not resolve them. No forced/breaking dependency downgrade was applied. A later audit retry was blocked by sandbox DNS; do not treat dependency security as clean. Review tooling patches separately before assessment delivery.

No environment files, Atlas/customer records, seed credentials, hosting services or GitHub remotes were changed. No deployment, seeding, commit or push was performed.

## Explicit local environment profiles — 18 November 2026

Added ignored `.env.development`/`.env.staging` selection for local API startup and seeding, root/workspace commands and credential-free examples. `npm run dev` now selects development explicitly. Selected profiles never read the legacy `.env`, reject missing files or missing URI/secret and override matching stale shell exports. `npm start` preserves hosted variable precedence and supports deployment without local files. The frontend continues using the same local API/socket proxy.

Preserved the original private `.env`; initialised the private staging file from its existing `zartash_staging` configuration only after checking the database name without printing credentials. Created a development template with a fresh local session secret and no database URI. The owner must supply the development Atlas URI once. No database connection, seeding, credential reset, branch checkout, push or hosting change was performed.

Executed `npm run test -w apps/api -- test/environment.test.js test/config.test.js`: **5 tests passed**. Changed-source ESLint, Prettier checks, `git diff --check` and ignore checks passed. Tests use only synthetic temporary files and no Atlas values. Full regression/build/browser checks were not rerun for this configuration-only increment, following the owner's focused-verification preference. Starting each profile against its configured Atlas database remains unverified.

Simplification requested immediately afterward: removed the redundant generic API `.env` only after confirming it was byte-identical to `.env.staging`, preserving all credentials there. Removed the frontend `.env` only after verifying it contained the built-in `/api` default and no custom settings. Exactly two active private files remain. Hosted startup now reads service variables only, with no generic `.env` fallback. Rechecked the same five focused tests, changed-source ESLint, formatting and whitespace checks successfully; no database was contacted.

Removed all four unused environment example/template files at the owner’s request. Only the private development and staging files remain; their contents were unchanged. Moved the variable reference into `LOCAL_ENVIRONMENTS.md` and updated setup/operations references. This template/documentation cleanup required only formatting, whitespace and file/ignore checks; application tests were not rerun. Earlier entries referencing example files describe historical changes.

## Message thumbnail overlap fix — 18 November 2026

Bound selected attachment thumbnails to explicit 52×44 pixels inside a clipped flex container. Portrait images can no longer expand an intrinsic grid track beyond their row into the Visibility field. Added a concise CSS comment explaining the fixed dimensions.

Focused Chrome layout checks used the built frontend with current source CSS injected and synthetic API responses/images. Verified one and three tall portrait attachments at desktop 1280px and mobile 390px: every thumbnail remained 52×44 and every attachment row ended above the Visibility label. Source CSS formatting and `git diff --check` passed. No full tests/build, Atlas access or deployed verification was needed/performed for this CSS-only fix.

## Submission package item 01 — source repository preparation, 18 November 2026

Inspected the assessment's six required submission items and started with source repository completeness. Local `staging-branch` at `bc0fbc1` was missing dev commits `55c124b` (environment profiles) and `501a560` (thumbnail correction, product PDF and restore documentation). Prepared a local `git merge --no-commit --no-ff dev-branch` without conflicts. Retained staging's safe startup diagnostics and configuration tests alongside explicit local environment loading. The merge remains uncommitted for owner review; no push, deployment or repository-sharing action was performed.

Updated README clone/setup/test/production-serving instructions, corrected obsolete statements about Git metadata and restore status, and added `SUBMISSION_PACKAGE.md` as the six-deliverable evidence index. Updated submission planning to follow the actual required package instead of treating optional AI differentiation as a requirement. Reviewer access is pending: the owner does not yet have the reviewer’s GitHub username/account email.

Executed release checks on the combined local source: `npm run format:check`, `npm run lint`, `npm run build` and `npm test` all passed. **143 tests passed: 80 backend and 63 frontend.** Tests use disposable MongoDB and synthetic data, not configured Atlas databases. The existing large frontend chunk warning remains (about 1.35 MB JavaScript / 429 KB gzip). Docker is unavailable in this terminal; the container job was not executed locally. A clean-machine install, remote GitHub Actions result and hosted acceptance for the final submitted commit remain external checks.

A read-only scan found no private environment files or backup paths tracked in the current index or reachable local branch history. A limited known-pattern scan checked 244 reachable historical blobs plus tracked working-tree text for credentialed MongoDB URIs, private keys, recognised GitHub tokens and AWS access-key patterns and found none. This is not a comprehensive secret audit. Both environment profiles, backup YAML and archive remain ignored. Relative links in the setup/submission documents resolve; whitespace and merge-conflict checks passed. No credentials or database records were printed or changed by these preparation checks.
