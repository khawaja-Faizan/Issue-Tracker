# Codex Instructions — Zartash Secure Client Service Portal

This is a JavaScript-only MERN monorepo. Do not add TypeScript.

## Project layout

- `apps/web`: React + Vite + Ant Design frontend.
- `apps/api`: Express + Mongoose API, sessions, tenant authorization, seed script.
- `docs`: product notes, ADRs, operations and roadmap.

## Non-negotiable engineering rules

1. Company A must never access Company B data. Enforce on the server; never rely on UI filtering.
2. Derive client organisation from authenticated user, not request body or query params.
3. Keep internal notes invisible to client users.
4. Preserve ticket activity history for status changes, assignment and comments.
5. Use JavaScript ES modules, `.js` and `.jsx` only.
6. Do not commit `.env`, credentials, tokens or customer data.
7. Run `npm run lint`, `npm test` and `npm run build` after changes.
8. When implementing a feature, update tests and docs. Explain design choices and trade-offs.
9. Do not replace the existing architecture without documenting why.
10. Keep UI functional and simple until explicitly asked to redesign.

## Initial Codex prompt

Read `AGENTS.md`, `README.md`, and all files in `docs/`. Inspect the project architecture and security-sensitive code. Run the available checks. Report what is complete, what remains unverified, and the top 5 risks. Do not modify code until I approve your proposed next steps.

## Final project conventions

- Use Node.js 20.19+ / npm 10+ and JavaScript ES modules; keep the MERN architecture and existing UI unless redesign is explicitly authorized.
- Run `npm ci` for reproducible installs. Preserve `.env` files; use the lockfile and never print credentials, connection strings, raw driver errors or request bodies.
- Format with `npm run format`; require `npm run format:check`, `npm run lint`, `npm test` and `npm run build` before handover.
- Keep Express assembly in `app.js`, HTTP endpoints in `routes/`, session/error middleware in `middleware/`, Mongoose schemas in `models.js`, and audited writes in `services/`.
- Every ticket lookup/list/dashboard query must use the authenticated user's tenant scope. Missing client tenant membership must fail closed. Internal activity filtering belongs in server queries.
- Ticket creation, assignment and status updates must commit their audit entry in the same transaction. Require Atlas/a replica set; test rollback and concurrent writes using disposable MongoDB.
- Define frontend routes in `apps/web/src/routes/` with React Router DOM, keep authentication state in `auth/`, and nest the portal shell through `layouts/PortalLayout.jsx`. Use the shared Axios client in `src/api.js` for HTTP transport.
- Keep frontend pages focused, reuse shared components, invalidate all affected ticket summaries on mutation, and clear tenant query data on session changes without destroying the active session observer.
- Tests must never use the configured Atlas database. Live database writes, demo seeding, credential resets and destructive operations require explicit authorization.
- Seed operations insert missing synthetic records and preserve existing users' credentials, roles and activation state. Do not use seeding to administer existing users.
- Update tests and documentation for behavior changes. Record verification limits honestly in `docs/VERIFICATION.md`.

The initial inspect-only instruction above applies to an initial review. Explicit subsequent authorization to implement changes, as in this cleanup task, permits implementation without repeating that review approval gate.

## Workspace design conventions

- UI redesign is authorized for the product-design task. Follow `docs/DESIGN_SYSTEM.md` and use the shared tokens/primitives instead of ad hoc page themes.
- Admin business context is a read filter, never a security boundary. Validate admin filter IDs, discard client context overrides and apply the same scope to tickets, totals and charts.
- Business-scoped query keys must include the selected organisation. Do not show previous-company placeholder data during a switch. Reset queue filters/page when switching businesses.
- Keep chart values backed by API aggregates with readable text equivalents. Preserve current statuses, priorities, activity visibility and admin-only write rules.
- Use explicit labels, visible focus, mobile drawer access and reduced-motion support. Keep comments explaining non-obvious security/state behavior.

## Accounts and real-time conventions

- Account/notification expansion is authorized. Follow `docs/ACCOUNTS_NOTIFICATIONS.md` and keep public registration strict: no user-supplied role or organisation ID, no automatic joining of existing companies and no email-ownership verification claims.
- Company/client creation and activation must use MongoDB transactions. Admin-created clients are inactive and activation-pending; never reset/reactivate disabled existing accounts through invitation APIs.
- Store activation digests only; enforce single use/expiry. Never log tokens/passwords or send plaintext passwords. Development link exposure requires explicit opt-in and is forbidden in production. Tests use injected fake delivery, never real SMTP.
- Persist per-admin notifications in the same transaction as client ticket/comment activity. Publish socket hints only after commit; clients cannot choose recipients or rooms. Revalidate active admin sessions before socket delivery and disconnect on logout/rotation.
- Notification APIs must always derive recipient ownership from `req.user`. Read operations are idempotent; socket hints invalidate query data instead of appending duplicate records.
- Company-route guards must be scoped to their own endpoints so they cannot intercept ordinary client ticket routes. Client comments use company scope, message-only schemas and public visibility; internal note access stays admin-only.
- New accounts and sockets must preserve the established design system, accessible loading/error states, pending submission locks and query invalidation for newly created businesses.

## CI workflow conventions

- Keep `npm run test:smoke` as the explicit critical-workflow check for successful login, client ticket creation and admin company provisioning. The GitHub smoke job is separate for visibility; `npm test` also includes these tests.
- Smoke checks must use real API routes, cookie-backed sessions and disposable MongoDB persistence. Use synthetic fixtures and injected invitation delivery; never require Atlas credentials, real SMTP, seed passwords or deployment secrets in CI.
- Keep the distinction between API smoke tests, browser checks and deployed verification explicit in documentation and handover reports.
