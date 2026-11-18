# Admin client request boards

## Plan and delivered behavior

1. Add a reversible desktop sidebar close/reopen control, retaining the existing mobile drawer.
2. Rename the Settings section/navigation label to **Theme**, retaining preview/apply/cancel behavior.
3. Open `/companies/:companyId/board` when an admin selects a client in the Clients directory or opens a newly provisioned workspace.
4. Show Open, In progress, Resolved and Closed columns with request cards. Support creation, assignment/unassignment, status movement and reversible removal.
5. Verify authorization, company scoping, audit transactions, paging and keyboard/touch equivalents; retain JavaScript MERN, Axios, React Router and the established palettes.

## Board interaction

Each status column initially loads 20 requests, newest first, and exposes **Load more** when more exist. Counts refer to the whole column, not just its loaded cards. Columns scroll vertically with their status heading kept visible. All four columns remain available on narrow devices through scrolling inside the board; the document itself should not overflow.

Drag a request by its grip into another status column on desktop. The **Move to** control performs the same action with keyboard or touch; native HTML drag-and-drop is not promised as a touch gesture on mobile browsers. No drag library was added. Cards retain links to full request details and conversations. Changes refetch persisted data; failed writes leave the card in its original column with an error message. Pending submission locks prevent duplicate or competing local board writes.

Create a request from the page header or a column. The form defaults to that column's status and supports title, description, priority and an optional active platform-admin assignee. The admin is recorded as creator/actor; creation on behalf of a company is separate from the existing client-only `POST /api/tickets` contract. Initial assignment creates its own history entry. Admin-originated creation does not send admin self-notifications; existing client-created ticket/comment notifications still work and invalidate boards.

## Removal policy

**Archive request** removes the card from the active board after confirmation. **Archived requests** shows those cards and offers **Restore request**. No ticket, conversation, notification or audit record is deleted. Archive state is specific to board organization: existing client request lists, detail pages and dashboard totals continue to include the request. Archiving does not change its lifecycle status. This keeps customer records available while allowing admins to clear and restore their working board.

## APIs and authorization

All endpoints below require an active authenticated platform admin. The company ID comes from the URL and is validated against an existing organisation. Client users cannot use these endpoints to select their own or another tenant. Existing client endpoints continue deriving organisation identity exclusively from the session-loaded user.

- `GET /api/companies/:companyId`: safe client name and creation date.
- `GET /api/companies/:companyId/tickets?status=open&archived=false&page=1`: one company/status column, total/pages and up to 20 cards. `status` is required; `archived` defaults to false. Query schemas reject unknown filters.
- `POST /api/companies/:companyId/tickets`: strict title/description/priority plus optional lifecycle status and nullable `assignedTo`. Reject organisation IDs, creator IDs and role injection in the body.
- `PATCH /api/companies/:companyId/tickets/:ticketId/status`: `{ status }`.
- `PATCH /api/companies/:companyId/tickets/:ticketId/assign`: `{ userId }`, with null clearing assignment. Non-null assignees must be active platform admins.
- `PATCH /api/companies/:companyId/tickets/:ticketId/archive`: `{ archived: true | false }`.

Every mutation loads the ticket by **both ticket ID and URL organisation ID inside the transaction**. A mismatched board/ticket pair returns 404 without writing. Ticket state and its activity entry commit or roll back together; retries of an unchanged status, assignment or archive flag add no duplicate activity. CSRF/session protections apply to these routes through the existing middleware. No destructive operation or company deletion endpoint was added.

The board URL is authoritative. Opening a board selects that client in the header. Changing header client context while on a board navigates to the corresponding board; selecting All Clients returns to the overview. Query keys include company, archive view and status, without previous-client placeholders. Columns poll every 30 seconds and refetch on focus; client notification events invalidate board queries. Admin status/assignment changes are not socket-broadcast to other admins, so their boards converge through polling/focus refresh.

## Model and deployment changes

`Ticket` adds nullable `archivedAt` and `archivedBy`, plus an index on `{ organisationId, archivedAt, status, createdAt }`. Missing legacy `archivedAt` fields match the active view's null filter, so no backfill is required. `TicketActivity.type` adds `archived` and `restored`; author role snapshots and public/internal visibility rules remain intact. Review index creation permissions/cost on the deployment database; no live migration or customer writes were run during implementation.

The existing assignment endpoint also accepts null for unassignment. Public client ticket creation remains unchanged and admin-only board creation is explicitly separate. Client-visible history includes archive/restore messages without revealing internal notes.

## Sidebar and Theme settings

The desktop header provides **Close sidebar** / **Open sidebar** with an expanded state and a browser-local `zartash.sidebar.closed` preference. Closing the sidebar releases its page width; reopening restores navigation. Mobile retains the labelled Open navigation button and dismissible drawer. Restricted storage falls back to in-memory behavior.

Signed-in theme controls are under **Profile menu → Settings → Theme**. Only the section/navigation wording and anchor changed; the three palettes, preview isolation, Apply/Cancel and stored preference contract remain compatible. Public account selectors retain their existing label.

## Verification

API integration tests cover role restrictions, wrong-company ticket IDs, on-behalf creation/ownership, initial assignment history, active-admin validation, nullable unassignment, legacy/paginated columns, archive/restore visibility, no-op idempotence and rollback on audit failure. DOM tests cover columns, drag and non-drag actions, creation, assignment, archive/restore, failed-write retention, paging, sidebar controls and client route guards. See `VERIFICATION.md` for executed results and real-browser evidence; browser and deployed checks are separate from DOM tests.

Local screenshots use synthetic data: [Olive](screenshots/client-board-olive.png), [Classic](screenshots/client-board-classic.png), [Dark](screenshots/client-board-dark.png), [mobile](screenshots/client-board-mobile.png).

## Request filters

Board controls offer debounced literal title/reference search, status, priority and assignee (including Unassigned), plus Clear filters. Status selects visible columns; the remaining filters are included in each column's query/cache key and applied by the API **inside the URL company scope**. Per-column pagination resets with filters. The All requests page retains its existing filters and sorting. Admin-created requests notify the selected company's active client users.
