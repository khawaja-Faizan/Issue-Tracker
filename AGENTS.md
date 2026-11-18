# Codex Instructions — Zartash Secure Client Service Portal

This is a JavaScript-only MERN monorepo. Do not add TypeScript.

## Project layout

- `apps/web`: React + Vite + Ant Design frontend.
- `apps/api`: Express + Mongoose API, sessions, tenant authorization, seed script.
- `docs/submission`: only the required running demo, two-page design PDF, quality evidence, operations and delivery summary. README is submission item 01.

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
- Update tests and documentation for behavior changes. Record verification limits honestly in `docs/submission/04_QUALITY_EVIDENCE.md`.

The initial inspect-only instruction above applies to an initial review. Explicit subsequent authorization to implement changes, as in this cleanup task, permits implementation without repeating that review approval gate.

## Workspace design conventions

- UI redesign is authorized for the product-design task. Follow `docs/submission/03_PRODUCT_DESIGN_NOTES.pdf` and use the shared tokens/primitives instead of ad hoc page themes.
- Admin business context is a read filter, never a security boundary. Validate admin filter IDs, discard client context overrides and apply the same scope to tickets, totals and charts.
- Business-scoped query keys must include the selected organisation. Do not show previous-company placeholder data during a switch. Reset queue filters/page when switching businesses.
- Keep chart values backed by API aggregates with readable text equivalents. Preserve current statuses, priorities, activity visibility and admin-only write rules.
- Use explicit labels, visible focus, mobile drawer access and reduced-motion support. Keep comments explaining non-obvious security/state behavior.

## Accounts and real-time conventions

- Account/notification expansion is authorized. Follow `docs/submission/05_OPERATIONS_HANDOVER.md` and keep public registration strict: no user-supplied role or organisation ID, no automatic joining of existing companies and no email-ownership verification claims.
- Company/client creation and activation must use MongoDB transactions. Admin-created clients are inactive and activation-pending; never reset/reactivate disabled existing accounts through invitation APIs.
- Store activation digests only; enforce single use/expiry. Never log tokens/passwords or send plaintext passwords. Development link exposure requires explicit opt-in and is forbidden in production. Tests use injected fake delivery, never real SMTP.
- Persist per-recipient notifications in the same transaction as client ticket/comment activity. Publish socket hints only after commit; clients cannot choose recipients or rooms. Revalidate active identity, role and organisation before socket delivery and disconnect on logout/rotation.
- Notification APIs must always derive recipient ownership from `req.user`. Read operations are idempotent; socket hints invalidate query data instead of appending duplicate records.
- Company-route guards must be scoped to their own endpoints so they cannot intercept ordinary client ticket routes. Client comments use company scope, message-only schemas and public visibility; internal note access stays admin-only.
- New accounts and sockets must preserve the established design system, accessible loading/error states, pending submission locks and query invalidation for newly created businesses.

## CI workflow conventions

- Keep `npm run test:smoke` as the explicit critical-workflow check for successful login, client ticket creation and admin company provisioning. The GitHub smoke job is separate for visibility; `npm test` also includes these tests.
- Smoke checks must use real API routes, cookie-backed sessions and disposable MongoDB persistence. Use synthetic fixtures and injected invitation delivery; never require Atlas credentials, real SMTP, seed passwords or deployment secrets in CI.
- Keep the distinction between API smoke tests, browser checks and deployed verification explicit in documentation and handover reports.

## Appearance conventions

- Support only Olive, Classic and Dark through the shared appearance provider/selector. Use semantic CSS variables for custom surfaces/charts and matching Ant Design tokens; preserve component layout and status meanings.
- Follow `docs/submission/03_PRODUCT_DESIGN_NOTES.pdf`. Keep the first-paint bootstrap and context allowlist/storage key aligned. Treat appearance as browser-local preference, never tenant identity or authentication state.
- Keep static Ant Design feedback themed through the root holder configuration, clean up storage/media-query listeners and honor reduced motion. Verify public pages, admin/client workflows and narrow layouts after palette changes.

- Signed-in appearance controls belong in Profile menu → Settings → Theme. Keep draft previews isolated until Apply, support Cancel, and label preview data as illustrative. Public account pages retain the shared immediate selector. Do not add placeholder settings sections for unimplemented features.

## Client board conventions

- Follow `docs/submission/03_PRODUCT_DESIGN_NOTES.pdf`. Admin board URLs are authoritative; validate the company and scope every mutation by both organisation and ticket IDs. Keep client creation on its existing session-scoped endpoint; use the separate admin-only board endpoint for on-behalf creation.
- Preserve transactional activity for creation, initial assignment, status moves, assignment clearing and archive/restore. Archive is reversible board organization, never deletion or a tenant visibility change. Existing client lists/history and dashboard totals keep archived records.
- Page each status column, include company/status/archive view in query keys, refresh all affected summaries after writes and keep failed writes in place. Native drag must have keyboard/touch Move to controls. Do not claim native touch dragging or real-time admin-to-admin status broadcasts.
- Keep desktop sidebar visibility browser-local and preserve the mobile drawer. The Settings section label is Theme; preview/apply/cancel behavior remains unchanged.

## Attachment conventions

- Follow `docs/submission/04_QUALITY_EVIDENCE.md`. Keep attachment reads behind ticket/company and activity-visibility authorization; never add a public static uploads directory. Store bounded supported attachments and metadata in the same transaction as ticket/comment history and notifications. Preserve legacy TicketImage records and image links.
- Require a trusted Origin for multipart ticket/comment uploads, authorize before parsing, validate decoded raster content, document/video signatures and UTF-8 text and preserve strict body schemas. Do not trust MIME/filenames, expose bytes in JSON or retain EXIF metadata.
- Use the shared multipart helper and authenticated Axios blob viewer; revoke object URLs when no longer used. Keep client and admin board creation compatible with existing JSON payloads.
- The owner's latest verification preference overrides the earlier blanket check rule for incremental changes: run relevant tests and changed-source lint/format checks; reserve the full suite/build/browser sweep for a release or changes that warrant them. Record exactly which checks ran.

- Seed identities may be configured using `SEED_ADMIN_EMAIL`, `SEED_CLIENT_A_EMAIL` and `SEED_CLIENT_B_EMAIL`. Preserve development defaults, validate/normalize distinct emails before writes, and retain insert-only semantics. Changing these values does not rename existing accounts.

- Both roles use the shared attachment picker/transport. Clients can attach only to their own organisation and public messages; internal-note metadata and bytes must remain admin-only. Enforce a combined three-file limit, 5 MiB input images and 10 MiB supported documents/videos. Never claim signature detection is malware scanning.
- Clients receive only their own current-organisation notifications for public admin replies, status changes and admin-created requests. Internal notes never notify clients. Server-derived recipient rooms must reject identity/role/company changes; do not trust socket auth IDs or room names.
- Board search/priority/assignee filters must be applied server-side inside the validated URL company and included in each column cache key.

## Local environment profiles

- Use explicit `npm run dev:development` or `npm run dev:staging` to select ignored `apps/api/.env.development` or `.env.staging`. Profiles are explicit, independent of Git branch, and must never silently fall back to another database.
- Document environment variable names in `docs/submission/05_OPERATIONS_HANDOVER.md`; keep only the two active private environment files and do not recreate unused templates. Preserve existing private files; do not derive development credentials by copying staging secrets. Local staging uses local HTTP/runtime settings; Render retains `npm start` and service-managed production variables.
- Shared environment loading belongs in `apps/api/src/loadEnvironment.js`; explicit local values override matching shell exports, while default hosted startup reads service-provided variables only. Keep exactly two active local API files; no generic API or frontend `.env` is needed. Seed profile commands select only; do not run them without database-write authorization. Test profile selection with synthetic temporary files, never Atlas.

- Submission snapshot `c7e447a` changes the root `npm run dev` alias to staging by owner choice. Preserve that choice and document it accurately; use explicit profile commands in reviewer instructions. This is not automatic branch-based environment selection.

- Maintain only the six required submission items: root README plus documents 02–06 in `docs/submission`. Keep AGENTS as working instructions. Consolidate evidence into the quality/operations documents; do not recreate historical logs, optional reports, separate indexes or duplicate design notes.
