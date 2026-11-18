# 02 — Running demonstration

Prepared 18 November 2026 for the Zartash Technical Project Lead assessment.

## Access

- Login: <https://zartash-portal-staging.onrender.com/login>
- Health: <https://zartash-portal-staging.onrender.com/api/health>
- Source: <https://github.com/khawaja-Faizan/zartash-portal>, branch `staging-branch`.
- Latest application/source revision at preparation: `c7e447a0021b28e17120a35f033385660004e7ef` (subsequent submission-document commits should also be identified when sent).
- Environment: assessment staging with synthetic client data; development has a separate database.

| Role / organisation   | Reviewer login                 | Password delivery                                   |
| --------------------- | ------------------------------ | --------------------------------------------------- |
| Platform Admin        | `admin.staging@zartash.demo`   | Share separately through the agreed secure channel. |
| Company A Client User | `clientA.staging@zartash.demo` | Share separately through the agreed secure channel. |
| Company B Client User | `clientB.staging@zartash.demo` | Share separately through the agreed secure channel. |

The application normalizes email case. No passwords, session cookies, activation tokens, database credentials or connection files are included in this package. The owner confirmed on 18 November that all three accounts successfully sign in to staging. This is owner-confirmed login evidence, not an assistant-executed authenticated test.

## Reachability evidence

Unauthenticated HTTPS GET checks on 18 November returned:

| Endpoint      | Result                                          |
| ------------- | ----------------------------------------------- |
| `/login`      | HTTP 200, HTML containing the application root. |
| `/api/health` | HTTP 200, JSON reporting `status: ok`.          |

These checks establish public reachability only. They do not establish which commit Render deployed or prove every authenticated workflow. Confirm the deployed commit in the Render dashboard. Render Free may show a startup/loading delay after inactivity; allow the service to wake before beginning the review. [Hosting limitations](https://render.com/docs/free).

## Suggested 8–10 minute demonstration

Use separate browser profiles/private windows for each role to keep sessions distinct. Perform writes only against the synthetic assessment workspace.

1. **Client A:** sign in, explain the dashboard counts and open the request list. Create a synthetic request such as “Assessment demo — report access”, choose a priority and attach a synthetic screenshot. Note the request URL for the isolation check.
2. **Admin:** sign in separately. Show the new-request notification and open its link. Select Company A in Client context and show the request board. Assign the request, move it to In progress and open its details.
3. **Conversation:** post a customer-visible response, then an internal admin note. Show the visibility setting before each submission. Client A sees the public reply and relevant notification; the internal note must not appear.
4. **Evidence/history:** Client A adds a public message with a synthetic attachment. Admin opens the attachment and shows author/time information and status/assignment history. Explain that internal-note files have the same privacy boundary as their note.
5. **Client B isolation:** sign in as Company B in a separate session. Open the Company A request URL. Expect the inaccessible/not-found response; Company A’s request must not appear in Company B’s list or dashboard. Use existing API isolation tests to explain that this rule is also enforced outside the UI.
6. **Admin workflow:** show priority/status/assignee filters, the All Clients overview and client-specific board. Demonstrate Move to as the keyboard/touch alternative to desktop dragging. Explain Archive/Restore preserves records instead of deleting them.
7. **Experience:** show Settings → Theme, preview a different theme, Apply/Cancel, and the sidebar controls. Finish by signing out.

Restore any demonstration status/assignment changes if agreed with the reviewer. Do not delete historical records or use real customer files for the demonstration.

## Invitations and registration

Public registration creates a new organisation and an initial Client User; it does not verify email ownership. Admin provisioning requires an invitation delivery channel. Render Free blocks outbound SMTP ports 25, 465 and 587, so the present SMTP transport must not be assumed to work there. Verify an allowed provider/port or disclose the limitation; do not enable development activation links or change `NODE_ENV` to development on the hosted service. Existing reviewer-account login and the core assessment workflow do not depend on creating a new invitation during the review.

## Final manual acceptance record

The rows below are intentionally pending until the owner/reviewer executes them on the submitted hosted revision; local automated results are documented separately.

| Hosted check                                                  | Evidence status                            |
| ------------------------------------------------------------- | ------------------------------------------ |
| Three reviewer logins                                         | Owner confirmed successful on 18 November. |
| Client creates a request and admin receives its notification  | Pending hosted walkthrough.                |
| Admin assignment/status update and readable history           | Pending hosted walkthrough.                |
| Public reply visible and internal note/file hidden to clients | Pending hosted walkthrough.                |
| Company B denied Company A direct URL and file access         | Pending hosted walkthrough.                |
| Image/document/video opening and reconnect recovery           | Pending hosted walkthrough.                |
| Render deployed revision matches intended submission revision | Owner to confirm from Render dashboard.    |
