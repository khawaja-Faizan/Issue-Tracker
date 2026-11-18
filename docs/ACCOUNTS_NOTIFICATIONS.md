# Accounts, conversations and real-time notifications

## Account policy

Public self-registration (`/register`) creates a new organisation and an active initial `client_user` in one MongoDB transaction, then redirects to login. The user cannot submit a role or organisation ID. Email is trimmed/lowercased, company names receive a normalized unique key, and passwords use bcrypt cost 12 with 12-character minimum/72-byte maximum. Duplicate email/company requests return 409 and validation failures return 400. Existing company names are also checked case-insensitively for legacy records without a key. Concurrent new registrations are constrained by database unique indexes.

**Email ownership is not verified.** Self-registration does not certify business ownership, a corporate domain or an email address; it never joins an existing company by matching a name/email domain. Public registration is rate-limited. Add email verification, organisational/domain review and stronger distributed abuse protection before offering the service broadly. No external verification system is claimed or silently enabled.

Admin company creation provisions an **inactive, activation-pending** initial client. No admin-selected password is requested, returned or emailed. A 32-byte random activation secret is stored only as a SHA-256 digest in `AccountActivation`, expires in 24 hours and is consumed in the same transaction as password establishment/account activation. Expiration is checked explicitly; TTL cleanup is not the authorization check. Resending rotates the digest, invalidating previous links. Existing active users and disabled clients that are not awaiting activation cannot be activated/reset through this endpoint. There is no general password reset or account reactivation feature.

Activation URLs use `/activate#token=…`; fragments are not transmitted to HTTP servers or normal access logs. The page removes the fragment from history and retains the token in component memory, sending it only in the HTTPS JSON activation body. Refreshing that cleaned page requires reopening the original invitation. Treat links as credentials: never log, paste into issues, include in screenshots or put in persistent browser storage. No third-party assets are loaded by the activation form. Activation establishes access but is not labelled email-ownership verification.

## Invitation delivery and configuration

Production invitations require SMTP configuration:

| Variable                     | Purpose                                                                |
| ---------------------------- | ---------------------------------------------------------------------- |
| `SMTP_HOST`                  | Mail server host                                                       |
| `SMTP_PORT`                  | 587 by default; commonly 465 with implicit TLS                         |
| `SMTP_SECURE`                | `true` for implicit TLS, otherwise STARTTLS is required                |
| `SMTP_USER`, `SMTP_PASSWORD` | SMTP authentication where required                                     |
| `MAIL_FROM`                  | Authorized sender address                                              |
| `WEB_ORIGIN`                 | Trusted frontend origin used for invitation links; HTTPS in production |
| `DEV_ACTIVATION_LINKS`       | Explicit local opt-in; ignored when `NODE_ENV=production`              |

SMTP debug/protocol logging is disabled. Delivery happens after the company/account transaction commits. A delivery failure leaves the account safely pending and returns `activationStatus=delivery_failed`; an admin can resend from Clients. No token is included in that failure response. If neither SMTP nor explicitly enabled development delivery is available, creation returns 503 **before any account/company write**. Mail delivery itself is not transactional and currently has no automatic durable retry worker.

For local development only, set `DEV_ACTIVATION_LINKS=true` in the existing API environment yourself and restart the API. An authorized admin then receives a single-use link in the creation/resend response and sees it in the drawer. It is never logged and can never be enabled by a production request or that flag in production. Open the link in a separate private browser session so the admin's current session is not confused with the invited client. Existing `.env` files are preserved; example files contain variable names only, not credentials.

## APIs

| Method/path                         | Access and behavior                                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| POST `/api/auth/register`           | Public, strict companyName/name/email/password/confirmPassword; creates a separate client company   |
| POST `/api/auth/activate`           | Public, strict token/password/confirmPassword; consumes unexpired invitation once                   |
| GET `/api/companies?search=&page=1` | Active platform admin; paginated names, creation dates, client/ticket counts and pending client IDs |
| POST `/api/companies`               | Active platform admin; strict companyName/name/email; pending account and invitation                |
| POST `/api/users/:id/activation`    | Active platform admin; empty JSON body; rotate/resend a pending invitation                          |
| POST `/api/tickets/:id/comments`    | Authenticated company client or platform admin; public message with optional supported attachments  |
| POST `/api/tickets/:id/notes`       | Existing admin-only public/internal note behavior is preserved                                      |
| GET `/api/notifications?page=1`     | Active admin/client; own records, current client organisation, unread count and 20-row pagination   |
| PATCH `/api/notifications/:id/read` | Active admin/client; own/current-organisation notification only; idempotent first-read timestamp    |
| PATCH `/api/notifications/read-all` | Active admin/client; own/current-organisation unread records only                                   |

Public registration/activation share a 10-attempt/IP/15-minute limiter. Admin company/invitation writes share a 20-attempt/IP/15-minute limiter. Existing JSON, Origin, SameSite cookie and authentication protections apply. Limits are process-local; use shared ingress protection for multiple instances.

Company creation invalidates both company-list and header-selector queries before allowing navigation into the new business context. Newly registered companies also appear on selector refetch. Clients never receive a Clients management screen or selector.

## Conversations and history

New activity records store an immutable `actorRole` snapshot with the author, ticket/company references, body and timestamp. Existing records remain readable and use the current populated role when available; unknown legacy roles are labelled unavailable. Public comments are 1–2,000 trimmed characters. Clients cannot provide visibility, author, role or organisation fields. A direct ticket lookup uses the same server-derived company scope before comment insertion, and cross-company comments return 404. Admin-only notes retain explicit public/internal visibility.

There are no activity edit/delete APIs; role/author/body fields are immutable through Mongoose updates. This is application-level history protection, not a tamper-proof database audit ledger. React renders message bodies as text; HTML is never injected. Conversation and operational activity are shown separately, chronologically. Mutation invalidation refreshes history without appending optimistic duplicate messages. Client comments create admin notifications. Public admin replies, status changes and admin-created requests notify active users in the ticket organisation; internal notes never notify clients. Both roles may attach supported files to messages; see `REQUEST_IMAGES.md`.

## Notification persistence and Socket.IO

Client-created tickets and their initial activity **and per-active-admin notifications** commit in one MongoDB transaction. Client comments likewise commit their activity and admin notifications together. Events are emitted only after commit; failed transactions emit nothing. Payloads include notification ID, ticket ID/title, company name, event type, timestamp and read state—never email addresses, comment bodies, hashes or internal-note text.

`server.js` attaches Socket.IO to the same HTTP server as Express. `io.engine.use(app.locals.sessionMiddleware)` restores the existing signed HTTP-only session. Handshake middleware loads an active admin or a client with organisation membership from MongoDB; anonymous, disabled and tenantless client accounts are rejected. The socket's user and private recipient/session rooms are server-derived. No client `join` or user-ID event is trusted or implemented. `allowRequest` checks the configured Origin (or browser same-origin Fetch Metadata for Origin-less polling), including WebSocket handshakes; CORS alone does not protect WebSocket connections.

Before each delivery, the server reloads the session and rechecks active identity, role and organisation membership. Idle connections are rechecked every 30 seconds. Logout/session rotation disconnects that session's sockets immediately. Role changes, expiry and revocation stop delivery; periodic checking removes idle stale sockets. Disconnect clears timers, and server shutdown closes Socket.IO before the database/session stores.

| Server event            | Payload/use                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `notification:created`  | Safe persisted notification; refresh notification/queue/dashboard queries and the affected ticket conversation |
| `notifications:changed` | Empty hint after reads; refresh persisted unread/read state in other tabs                                      |

The frontend connects for both roles, uses cookies with `withCredentials`, refetches on reconnect/focus and polls every 30 seconds as a fallback. It invalidates queries instead of appending event payloads, so repeated hints cannot duplicate notifications or inflate unread counts. Clicking a record marks it read before navigating to the full ticket ID. API ownership and current client organisation checks remain authoritative, including after a company transfer. The drawer scrolls its list independently while read controls and pagination remain accessible.

Set public `VITE_SOCKET_PATH` if the Socket.IO path differs from `/socket.io`. Vite proxies that path, including upgrades, to the API locally. Production must proxy both `/api` and `/socket.io` to the same Node service, preserve trusted headers, support WebSocket upgrades and allow long-polling requests. Maintain same-origin HTTPS cookie settings.

## Models and indexes

- Organisation: optional normalized `nameKey`, unique sparse index for new provisioning; original name index remains. Legacy keys are not automatically backfilled or existing indexes dropped. Audit duplicates and approve any live migration separately.
- User: `emailVerified=false`, `activationPending=false` defaults; existing accounts remain valid. Existing unique normalized-email and company/role indexes remain.
- TicketActivity: optional immutable role snapshot for forward-compatible legacy history, immutable author/body fields; existing chronological ticket index remains.
- AccountActivation: unique user ID, unique token digest, expiration TTL index with `expireAfterSeconds=0`.
- Notification: recipient, ticket/company, event key/type, title/company snapshots, first read timestamp and creation/update timestamps. Unique `(recipientId,eventKey)` prevents duplicate persistence; `(recipientId,readAt,createdAt)` supports unread/history access.

Review/create the new indexes in staging before production use. No live migration, destructive cleanup or live demo seeding is performed as part of verification.

## Reliability and remaining deployment work

Persistence is the delivery guarantee. There is a small post-commit/process-crash window in which an immediate socket hint can be missed; login/reconnect/fallback polling recovers the stored record. There is no transactional outbox worker or SMTP retry queue. Notification retention is currently indefinite; define a policy before large-scale operation. Multi-instance Socket.IO needs a shared adapter and appropriate load-balancer affinity for polling; process-local rate limits also need shared enforcement. Configure SMTP, validate production TLS/proxy behavior, test actual mail delivery privately and review registration abuse/email-verification policy before launch.

## Admin display terminology

Admin-facing copy uses Client/Clients for organisations and User/Users for their accounts. The management screen is labelled Clients and its header selector uses Client context / All Clients. Public registration keeps Company name; API paths, payload fields and stored organisation names are unchanged.
