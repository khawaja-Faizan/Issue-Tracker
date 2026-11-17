# Submission work plan — 17 November 2026

| Objective              | Work and acceptance evidence                                                                                                                                                            | Current state                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Distinctive feature    | Decide a defensible Zartash differentiator, implement with tenant/activity tests and document comparison limits                                                                         | Deferred at the owner's request; do not implement until revisited |
| Three themes           | Olive, Classic blue/white and Dark; Settings previews/apply/cancel, persisted preference, public/authenticated/mobile screens and charts                                                | Implemented and locally verified; deployed verification pending   |
| Git, CI and deployment | Initialize a clean repository, exclude secrets, connect the owner's GitHub repository, run actual CI, deploy a same-origin Node/Socket.IO service with Atlas, verify HTTPS and recovery | Local preparation; repository/hosting details and access needed   |
| Submission planning    | Requirements/evidence matrix, demo walkthrough, configuration/limitations disclosure, release checklist, and final go/no-go review                                                      | In progress                                                       |

## Delivery order

1. Complete theme tokens, selection, persistence, accessible states and browser checks.
2. Prepare one-origin production serving, a portable deployment artifact and CI checks without changing the MERN runtime.
3. Connect the chosen GitHub repository, publish a reviewed source snapshot with real commit history, and observe CI. Never fabricate commits or successful pipeline runs.
4. Deploy with an approved hosting account; configure secrets in the host, not in Git or browser settings. Verify sessions, company isolation, registration/invitations, sockets, themes and direct URLs under HTTPS.
5. Revisit the distinctive feature with the owner before coding it. Approval alone is not a unique claim: competing products already support configurable approvals. A focused resolution-evidence/client-confirmation workflow is a candidate, not an asserted market first.
6. Perform the final requirements review and assemble the assessment handover.

## External inputs

- GitHub repository URL, or owner/name for a new repository, and intended private/public visibility. The owner already has GitHub; no credentials should be pasted into chat.
- Hosting account/provider, project ownership, public assessment URL/domain preference and acceptable plan/cost.
- Assessment's original mandatory requirements and submission format, if they differ from the existing product/delivery notes.
- Production SMTP configuration for invitations, or an explicitly documented restriction; development activation links must never be enabled in production.
- A disposable assessment database or approval for any writes to an existing database. Use only synthetic demo accounts/data for review.

## Submission gate

- [ ] Distinctive feature decision completed or explicitly excluded with the owner's agreement.
- [x] All three themes verified locally and preference persists without exposing account data; deployed checks remain in the deployment gate.
- [ ] Local formatting, lint, automated tests and build pass.
- [ ] Repository contains no `.env`, activation secrets, credentials or customer data.
- [ ] GitHub CI has actually passed on the submitted commit.
- [ ] Deployed HTTPS URL and full browser journeys verified, including Socket.IO and secure cookies.
- [ ] Company A/B isolation and admin/client permissions demonstrated.
- [ ] Invitation policy and email-verification limitations disclosed.
- [ ] Backup/restore evidence completed if required; never mark the existing unperformed restore as done.
- [ ] README/runbook/architecture and demo instructions match the released version.
- [ ] Actual requirement-by-requirement evidence and remaining limitations reviewed before submission.

## Evidence honesty

Local passing tests do not prove deployed behavior. A workflow file is not a successful CI run. A Dockerfile is not a built/published image. Hosted frontend assets alone are not a working Express/MongoDB/Socket.IO deployment. Record each external verification with its returned URL/commit/run result.
