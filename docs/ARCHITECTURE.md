# Architecture and decisions

## Architecture

Browser (React/Vite/Ant Design) → same-origin `/api` reverse proxy → Express REST API → MongoDB Atlas.
Server sessions stored in MongoDB; session cookie is HTTP-only. API authorization uses the session-derived user identity and tenant.

## Decisions

### ADR-001 JavaScript instead of TypeScript

Selected JavaScript ES modules for both apps to fit team familiarity and delivery time. Alternative: TypeScript adds compile-time safety. Trade-off: runtime Zod/Mongoose validation and stronger tests are essential.

### ADR-002 MongoDB instead of PostgreSQL/MySQL

MongoDB and Mongoose support this modest ticket/document model, Atlas managed hosting, and a fast Node integration. PostgreSQL would offer stronger foreign-key integrity and row-level security; it is a legitimate alternative, perhaps preferable for complex reporting. Mitigation: server-scoped queries, indexes, integration tests, schema validation. No claim that MongoDB is inherently more scalable.

### ADR-003 Express instead of NestJS

Small API, straightforward routing and middleware. NestJS provides more conventions for a large team. Trade-off: we must maintain discipline in our own module boundaries.

### ADR-004 React/Vite instead of Next.js

The portal is primarily authenticated, so public SEO is not a requirement. React/Vite is familiar and straightforward. Next.js could consolidate some deployment concerns; our separate API adds integration overhead.

### ADR-005 Modular monolith instead of microservices

One deployable backend avoids distributed operational complexity. Microservices are not justified by this MVP's scope.

### ADR-006 Mongo-backed sessions instead of localStorage JWT

Server-controlled session invalidation and HTTP-only cookie reduce exposure of tokens to browser JavaScript. Trade-offs: session store availability, CSRF strategy, cookie/proxy configuration. Same-origin deployment recommended.

## Data model

- Organisation: name.
- User: organisationId (nullable for admin), name, email, bcrypt hash, role, active.
- Ticket: organisationId, createdBy, assignedTo, title, description, priority, status, timestamps.
- TicketActivity: ticketId, organisationId, actorId, type, message, from/to, visibility, timestamps.

## API

- POST `/api/auth/login`; POST `/api/auth/logout`; GET `/api/auth/me`
- GET `/api/dashboard`
- GET `/api/tickets`; POST `/api/tickets`; GET `/api/tickets/:id`
- PATCH `/api/tickets/:id/status`; PATCH `/api/tickets/:id/assign`
- POST `/api/tickets/:id/notes`
- GET `/api/users/assignees`; GET `/api/organisations` (admin only)
- GET `/api/health`

## Tenant boundary

For client queries, the server inserts `organisationId` from the authenticated user. A client cannot choose an organisation via JSON or query parameters. A direct ID lookup is constrained by the same tenant. Activity history also checks organisation and public visibility. Tests assert the boundary.

## Known improvements

- Validate transaction permissions and latency in the deployed Atlas environment.
- Extend the existing ticket service when adding audited mutations.
- Stronger CSRF token support if browser deployment topology changes.
- Operational metrics and request correlation IDs.

## ADR-007 Atomic audit writes and module boundaries

Ticket creation, status updates and assignment use the existing Mongoose connection's transaction helper. The ticket and activity entry either both commit or both roll back; driver retries handle conflicting writes. No-op status/assignment updates create no duplicate activity. Notes are a single activity insert and need no multi-document transaction. Atlas or another replica set is now required, including in integration tests. This trades standalone MongoDB compatibility for reliable audit history without changing the MERN architecture or schema collection layout.

Express assembly lives in `app.js`; route modules handle HTTP validation and responses, middleware reloads session identities and sanitizes errors, and services own audited mutations. Frontend pages and shared components retain the existing Ant Design layout. Successful writes invalidate list, recent-ticket and dashboard queries. Session changes cancel queries and remove tenant cache entries while preserving the active session observer.

## ADR-008 Tooling and dependency maintenance

Prettier supplies consistent repository formatting. ESLint includes React Hooks rules; Vitest covers API integration/configuration and frontend DOM flows. Security updates to Vitest, Zod and React Router preserve the existing application APIs and are validated by regression tests. Node 20.19+ is the minimum for the installed tooling. The npm lockfile is part of the deliverable.

## Frontend route structure

`main.jsx` owns the single React Router DOM `BrowserRouter`. `App.jsx` composes `AuthProvider` and `AppRoutes`; it contains no route definitions or API calls. `routes/AppRoutes.jsx` is the route tree. `ProtectedRoute` handles session loading/errors and redirects anonymous requests to `/login`; `RoleRoute` limits client-only ticket creation. `PortalLayout` renders the existing shell around a nested `Outlet`. `LoginRoute` restores protected deep links after sign-in, including query strings and fragments.

Session state and login/logout lifecycle live in `auth/AuthProvider.jsx`, exposed through `useAuth`. Keeping session ownership separate from route redirects allows guards and layouts to share the current identity without duplicating requests or passing authentication through every component. Existing page components keep their current user props to minimize unrelated changes.

All HTTP requests use the shared Axios instance in `src/api.js`, with the configured API base URL, session credentials, JSON headers and the session-expiration interceptor. React Query manages request caching and mutation lifecycles; Axios handles transport. Frontend role guards control navigation; server checks enforce authorization and organisation isolation.

## ADR-009 Business context and scoped analytics

`services/ticketQueries.js` validates queue filters and builds a scope on top of `ticketScope`. Only platform admins can apply `organisationId` or `assignee` filters. Client-supplied versions are discarded and the client company still comes from the current database user. IDs are validated before ObjectId conversion; search is bounded to 100 characters and regex metacharacters are escaped.

`GET /api/tickets` accepts `page`, `search`, `status`, `priority`, `sort`, and admin-only `organisationId`/`assignee`. Sort values are `newest`, `oldest`, `updated`, `title`, `priority`; page size stays 20. Missing filters preserve existing behavior; malformed supported filters return 400. `assignee=unassigned` selects null assignments. Short reference search uses a suffix expression under the same tenant scope. This and literal substring search are suitable for the current dataset; larger deployments should evaluate indexed search and avoid deep offset pagination.

`GET /api/dashboard` adds `byPriority` and admin-only `byBusiness` while preserving `total` and `byStatus`. A MongoDB `$facet` follows a single company `$match`, so every chart shares the tenant boundary. Business names are joined only for admins. No new write endpoints or visibility rules are introduced.

The frontend `BusinessProvider` persists the selected admin company in session storage per identity/tab. This preserves context without adding organisation parameters to client-facing detail links. Changing context remounts the queue to reset filters/page and changes dashboard/recent/list cache keys. Session replacement clears saved contexts and tenant cache entries. Direct admin ticket details show the ticket's actual business even when reached from another selected context; the selector is a queue/analytics filter, not an additional admin authorization boundary.

## ADR-010 Interface foundations and charts

Central Ant Design tokens, native system typography, responsive CSS and shared primitives replace scattered visual styles. Native system fonts remove the external font request. Small SVG/CSS distribution charts avoid adding Recharts for simple count breakdowns and keep equivalent data available as text. Reduced-motion CSS disables optional entrances/transitions. Synchronous locks plus disabled controls prevent duplicate form submissions during React's pending-render gap.

## ADR-011 Socket.IO with persisted recipient notifications

Socket.IO attaches to the existing Express HTTP server and shares the exact session middleware/store. Authenticated active admins and clients with organisation membership join server-derived recipient/session rooms; no client room or ID is trusted. Handshake Origin checks cover WebSockets as well as polling, and sessions/roles are revalidated before delivery and periodically while idle. Logout/rotation disconnects the session. This follows the [Socket.IO session integration guide](https://socket.io/how-to/use-with-express-session) and [Origin/CORS guidance](https://socket.io/docs/v4/handling-cors/).

MongoDB notification records are committed in the ticket/comment transaction. Socket hints are emitted after commit, and React Query refetches persisted records rather than appending payloads. This adds offline history, safe unread ownership and duplicate-resistant delivery without replacing the session architecture. The trade-off is a post-commit hint-loss window recovered by reconnect/30-second fallback polling; multiple API instances need a shared socket adapter. See `ACCOUNTS_NOTIFICATIONS.md` for the event/API contracts and operational limits.

## ADR-012 Separate registration and invitation activation policies

Public registration creates an active initial client for a new isolated company, with no email/domain ownership verification claim and no joining of existing companies. Admin provisioning creates an inactive activation-pending client instead of assigning a password. A cryptographically random token is stored as a digest, expires in 24 hours and is consumed atomically with activation. Disabled existing accounts cannot be reactivated by invitation endpoints.

SMTP sends password-setting links after commit; explicitly enabled development-only links provide a local fallback. Missing delivery fails before provisioning, while mail failure after commit leaves a recoverable pending account. There is no password reset, automatic outbox retry or email-verification service in this release. Normalized company keys add uniqueness for new accounts without dropping/backfilling live indexes. Policy, schema/index changes and required configuration are documented in `ACCOUNTS_NOTIFICATIONS.md`.

## ADR-013 Public conversations with preserved internal notes

The public comment endpoint accepts authenticated clients only through existing company scope, and admins across companies. The original admin note endpoint remains compatible, including explicit internal visibility. New activities snapshot the author's role and preserve immutable author/body fields, with no edit/delete route. Comments are rendered as text and stored in chronological history. Client comments notify admins; public admin replies notify the owning company’s active clients. Internal notes never generate client notification payloads. Legacy records retain readable fallback roles without inventing historical snapshots.

## ADR-014 Browser appearance with isolated settings previews

Olive, Classic and Dark use shared semantic CSS roles and matching Ant Design palettes, preserving component layouts and tenant rules. Appearance lives under the existing protected `/settings` route for both roles, reached through the profile menu. Section navigation starts with the implemented Appearance section only. Candidate palettes style an isolated miniature workspace; an explicit Apply updates the live provider and localStorage, while Cancel or leaving the page discards the draft. Public account pages use an immediate selector.

The preference is a browser-local palette ID rather than a user/organisation record. This avoids a settings API or schema migration for a presentation preference, at the cost of no cross-device synchronization. An external bootstrap restores first-paint colors under the existing CSP. Storage/media-query listeners are cleaned up, reduced motion applies to library popups too, and static Ant Design feedback gets the same provider through its supported holder configuration. See `THEMES.md` for contracts and verification.

## ADR-015 Company-scoped admin boards and reversible archiving

Client directory navigation opens a protected company-specific status board. Its dedicated admin API binds company and ticket IDs inside audited transactions and permits on-behalf creation without relaxing the existing client-only creation endpoint. Each status column is independently paginated and scoped by company/archive view. Native HTML dragging plus an equivalent status selector avoids a new dependency while supporting keyboard/touch actions; native touch dragging is a documented limit.

Archive/restore was chosen over hard deletion to retain immutable customer history. New archive metadata and an indexed null filter support legacy tickets without backfill; client lists/details and dashboard totals remain unchanged. Board writes invalidate related caches, client notifications refresh boards, and periodic polling recovers other admin changes. A general settings API, arbitrary tenant overrides, hard deletion and extra workflow statuses are unnecessary. See `CLIENT_BOARD.md` for endpoints and operational trade-offs.

## ADR-017 Extend private attachments and client notifications

Reuse `TicketImage`/`ticketimages` for bounded images, PDF/TXT and MP4/WebM instead of creating public disk uploads or requiring a storage service. Nullable activity associations inherit the immutable activity's visibility, checked on metadata and binary reads. Legacy image records/routes remain compatible. Signature detection uses `file-type`; image normalization remains Sharp. This avoids hand-maintaining binary magic parsers, at the cost of one focused dependency. Signature checks do not establish malware safety or complete video/document validity. Documents download rather than render inline.

Reuse persisted per-recipient notifications for public admin replies, status changes and on-behalf creation. Client API reads additionally match current organisation; sockets revalidate identity/role/organisation and derive rooms server-side. Internal activity never enters notification payloads. Durable records plus polling retain the existing post-commit recovery model and no email notification service is added. Board search/priority/assignee reuse server query construction under the authorized URL company.
