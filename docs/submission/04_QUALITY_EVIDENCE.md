# 04 — Quality evidence and known limitations

Prepared 18 November 2026. Evidence is labelled by its source and execution scope; a local pass does not imply a deployed pass.

## Executed results

| Evidence                        | Result                                                       | Revision/scope                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full `npm test`                 | **143 passed: 80 API/configuration/socket, 63 frontend DOM** | Combined staging/dev source prepared before commit `ca66720`; disposable MongoDB and synthetic files.                                                                   |
| `npm run lint`                  | Passed                                                       | Same combined local source.                                                                                                                                             |
| `npm run format:check`          | Passed                                                       | Same source; submission documents checked again during packaging.                                                                                                       |
| `npm run build`                 | Passed, existing large-chunk advisory                        | Same combined local source; about 1.35 MB JavaScript / 429 KB gzip.                                                                                                     |
| Local UI/browser checks         | Passed the recorded journeys                                 | Earlier local/disposable runs; later attachment/filter/scroll checks also use synthetic UI fixtures. Execution boundaries are detailed under Browser/UI evidence below. |
| Latest CI jobs                  | Owner reports checks, smoke and Docker jobs green            | Reported for latest staging commit `c7e447a`; exact run URL not yet supplied or independently inspected.                                                                |
| Public staging login and health | HTTP 200; health JSON `status: ok`                           | Unauthenticated HTTPS checks on 18 November.                                                                                                                            |
| Three staging account logins    | Owner confirmed successful                                   | Admin, Company A and Company B; no passwords recorded.                                                                                                                  |
| Backup/recovery                 | Counts and parent links verified                             | `zartash_dev` restored into `zartash_restore_dev`; 36 documents. Recovered app login/file opening remain pending.                                                       |

The latest application commit `c7e447a` changes only the root `dev` alias to staging. Focused configuration/environment tests were rerun during submission preparation: **8 passed**. Documentation added afterward does not change application behaviour. No new full regression or browser sweep is claimed for those document-only edits.

## Security and functional coverage

| Behaviour                                                            | Evidence location                                                                                                                                      |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Company-bound ticket creation; forged organisation rejection         | `apps/api/test/portal.test.js`: client creates ticket scoped to own company and cannot forge organisationId.                                           |
| Company A/B listing, direct-detail and dashboard isolation           | `portal.test.js`: blocks cross-company listing, detail and dashboard leakage; ignores forged client context.                                           |
| Admin-only status/assignment/directories and public/internal notes   | `portal.test.js`: restricts client management actions; client sees only public notes.                                                                  |
| Safe sessions, logout, invalid credentials, revocation and CSRF      | `portal.test.js`: session rotation, disabled-user denial, Origin/content-type validation and rate limiting.                                            |
| Audit persistence and transaction rollback                           | `portal.test.js`: complete public history, rollback on audit failure and concurrent status writes.                                                     |
| Registration, activation and role-escalation prevention              | `apps/api/test/accounts-notifications.test.js`: strict fields, duplicate handling, activation expiry/replay and production development-link denial.    |
| Notification ownership, offline persistence and socket access        | `accounts-notifications.test.js`: recipient reads, public client delivery, logout/revocation and company-transfer disconnection.                       |
| Files in requests and messages; internal/cross-company binary denial | `apps/api/test/images.test.js`: actual image normalization, document/video signature checks, hidden internal metadata/files and failed-write rollback. |
| Critical successful workflows                                        | `apps/api/test/smoke.test.js`: login, ticket creation and admin company provisioning with fake invitation delivery.                                    |
| Route/form/board/notification interactions                           | `apps/web/test/`: React DOM tests with mocked transport; these are not deployed end-to-end checks.                                                     |

Reproduce automated checks with `npm ci`, `npm run format:check`, `npm run lint`, `npm test` and `npm run build`. `npm run test:smoke` exposes the three critical API cases separately; these are already included in the full suite. Tests do not use configured Atlas databases or send actual invitation emails.

## Security review boundary

No private environment files or backup paths were tracked in the inspected index/reachable local history. A limited known-pattern scan of 244 historical file blobs and tracked working-tree text found no credentialed MongoDB URIs, private keys, recognized GitHub tokens or AWS key patterns. This does not constitute a comprehensive secret scan, penetration test or compliance certification.

## Known limitations

1. **Hosted acceptance:** complete the manual workflow matrix in `02_RUNNING_DEMONSTRATION.md`; public health and successful login alone are insufficient.
2. **Invitations:** Render Free blocks standard SMTP ports. An allowed delivery route has not been verified. Development-only activation links are never enabled in production.
3. **Account policy:** registration does not verify email/company ownership. Password reset, MFA/SSO, broader user administration and strict service-level workflows are not implemented.
4. **File handling:** supported bounded formats only; signature checks are not malware scanning or proof of playable video encoding. Real deployed document/video checks remain pending.
5. **Operating scale:** process-local throttling, one-hop proxy assumptions and single-instance socket delivery need review before scaling. Notification retention and shared cache/adapter strategy are future operations work.
6. **Dependencies/performance:** the previous install reported five high-severity findings in the development tooling chain. Compatible update did not clear them; no clean later audit is claimed. The bundle-size advisory remains.
7. **Recovery:** the isolated restore satisfies a real database-recovery exercise, but application-level recovery, scheduled backups and recovery-time/data-loss targets have not been demonstrated.
8. **Accessibility/coverage:** recorded desktop/mobile checks are not a complete cross-browser, assistive-technology or load-testing certification.

Recovery counts, archive fingerprint, commands and remaining recovery checks are preserved in the [operations handover](05_OPERATIONS_HANDOVER.md#recorded-restore-demonstration). No inferred performance improvement or customer satisfaction metric is claimed.

## Browser/UI evidence

- Earlier production-frontend/Express checks used a disposable MongoDB replica set and synthetic accounts. Recorded journeys covered company context and dashboard counts, queue filtering, public/internal activity, request creation, sign-out, responsive navigation and company-access denial. These were local checks, not hosted staging acceptance.
- Theme verification covered Olive, Classic and Dark, isolated preview/apply/cancel, browser preference persistence and mobile layouts. Client-board verification covered creation, assignment, native desktop drag, keyboard/touch Move to, archive/restore, pagination and company-bound mutations. Wider accessibility/cross-browser certification is not claimed.
- On 18 November, targeted Chrome checks with the built frontend and synthetic intercepted API responses confirmed the client message attachment picker, client notification bell, independent notification scrolling at desktop/mobile widths and scoped admin board search. Fixture checks do not establish live server delivery or real video playback.
- The portrait-thumbnail fix was checked in Chrome using the built frontend with current source CSS injected: one and three synthetic tall images at 1280px and 390px stayed 52×44 pixels, and their rows ended above Visibility. This was a targeted layout check, not a new full browser sweep.

## Documentation consolidation check

On 18 November, historical work logs, optional product reports, standalone feature notes and their screenshots were removed from the working submission tree at the owner's request. Current results, limitations, essential setup rules and the complete restore record were consolidated into the required submission documents. This consolidation changes documentation only; no new application test/build result is claimed. Formatting, local-link checks, two-page PDF validation, archive integrity and private-file exclusion are checked at handover.
