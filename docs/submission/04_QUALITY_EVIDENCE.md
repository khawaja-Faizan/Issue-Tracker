# 04 — Quality evidence and known limitations

Prepared 18 November 2026. Evidence is labelled by its source and execution scope; a local pass does not imply a deployed pass.

## Executed results

| Evidence                        | Result                                                                                   | Revision/scope                                                                                                                                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full `npm test`                 | **143 passed: 80 API/configuration/socket, 63 frontend DOM**                             | Fresh pre-deployment run on 18 November against the current staging working tree (application baseline `c7e447a`); disposable MongoDB and synthetic files.                                                            |
| `npm run lint`                  | Passed                                                                                   | Same fresh pre-deployment run.                                                                                                                                                                                        |
| `npm run format:check`          | Passed                                                                                   | Current staging tree; documentation formatting rechecked after recording results.                                                                                                                                     |
| `npm run build`                 | Passed, existing large-chunk advisory                                                    | Current staging tree; about 1.35 MB JavaScript / 429 KB gzip.                                                                                                                                                         |
| Local UI/browser checks         | Passed the recorded journeys                                                             | Fresh actual-backend Chrome run: 15 checkpoints passed with disposable data and no page errors. Earlier fixture checks are distinguished below.                                                                       |
| Latest CI jobs                  | Owner reports checks, smoke and Docker jobs green                                        | [GitHub Actions run 44295057138](https://github.com/khawaja-Faizan/zartash-portal/actions/runs/44295057138); owner confirms green. Private run status, job details and head commit were not independently accessible. |
| Public staging login and health | HTTP 200; health JSON `status: ok`                                                       | Unauthenticated HTTPS checks on 18 November.                                                                                                                                                                          |
| Three staging account logins    | Owner confirmed successful                                                               | Admin, Company A and Company B; no passwords recorded.                                                                                                                                                                |
| Backup/recovery                 | Counts and parent links verified                                                         | `zartash_dev` restored into `zartash_restore_dev`; 36 documents. Recovered app login/file opening remain pending.                                                                                                     |
| Staging backup/recovery         | Owner reports successful restore; independently verified counts and six core collections | `zartash_staging` → `zartash_restore_staging`: nine source collections / 16 documents match; no attachments in this snapshot; recovered app checks pending.                                                           |

The latest application commit `c7e447a` changes only the root `dev` alias to staging. At the owner’s request, a fresh full pre-deployment check passed **143 tests**, formatting, lint, production build and the **15-checkpoint actual-backend Chrome run**. The three smoke cases are included in `npm test` and were not redundantly rerun. No application code, dependency versions or configured Atlas records were changed. Temporary browser test selectors/save synchronization were corrected before the final clean passing run; those changes were outside the application.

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
6. **Dependencies/performance:** fresh `npm audit --omit=dev --json` reported **zero known production advisories**. The full audit still reports **five high-severity development-tooling findings** involving picomatch and its fdir/tinyglobby/Vite/Vitest dependants. No forced downgrade or dependency change was applied. The bundle-size advisory remains; neither the audit nor these tests constitute a complete security/performance assessment.
7. **Recovery:** the isolated restore satisfies a real database-recovery exercise, but application-level recovery, scheduled backups and recovery-time/data-loss targets have not been demonstrated.
8. **Accessibility/coverage:** recorded desktop/mobile checks are not a complete cross-browser, assistive-technology or load-testing certification.

Recovery counts, archive fingerprint, commands and remaining recovery checks are preserved in the [operations handover](05_OPERATIONS_HANDOVER.md#recorded-development-restore-demonstration). No inferred performance improvement or customer satisfaction metric is claimed.

## Browser/UI evidence

### Latest pre-deployment actual-backend check — 18 November 2026

Headless Chrome exercised the freshly built frontend served by Express with actual sessions, Mongoose transactions, Socket.IO and a disposable MongoDB replica set. API responses were not mocked. Synthetic accounts, a generated portrait image, a PDF transport fixture, a UTF-8 comment file and a browser-recorded VP8/WebM clip were used. The clip decoded to the expected dimensions; the PDF download check verifies transport rather than PDF rendering. All 15 checkpoints passed:

- Real UI login for all three roles/company accounts.
- UI creates a persisted request with image, PDF and real recorded WebM.
- Admin live notification opens correct request and marks it read.
- Protected image and browser-recorded video decode from actual API blobs.
- Protected PDF download.
- Admin UI status update.
- Portrait preview remains above Visibility.
- Public reply visible; internal note metadata and binary hidden from client.
- Company B denied direct request URL and attachment API.
- Client UI submits a message attachment.
- Admin company board and search.
- All three theme previews/applications.
- Mobile request page contains layout at 390px.
- UI logout invalidates session.
- No browser page errors.

The database, HTTP/socket server, session store and browser were shut down afterward. No configured Atlas database, real SMTP sender, production password or actual customer file was used. Actual hosted behaviour, real email delivery, other video codecs/formats, all browser/device combinations and Docker remain outside this check.

### Earlier targeted checks

- Earlier production-frontend/Express checks used a disposable MongoDB replica set and synthetic accounts. Recorded journeys covered company context and dashboard counts, queue filtering, public/internal activity, request creation, sign-out, responsive navigation and company-access denial. These were local checks, not hosted staging acceptance.
- Theme verification covered Olive, Classic and Dark, isolated preview/apply/cancel, browser preference persistence and mobile layouts. Client-board verification covered creation, assignment, native desktop drag, keyboard/touch Move to, archive/restore, pagination and company-bound mutations. Wider accessibility/cross-browser certification is not claimed.
- On 18 November, targeted Chrome checks with the built frontend and synthetic intercepted API responses confirmed the client message attachment picker, client notification bell, independent notification scrolling at desktop/mobile widths and scoped admin board search. Fixture checks do not establish live server delivery or real video playback.
- The portrait-thumbnail fix was checked in Chrome using the built frontend with current source CSS injected: one and three synthetic tall images at 1280px and 390px stayed 52×44 pixels, and their rows ended above Visibility. This was a targeted layout check, not a new full browser sweep.

## Documentation consolidation check

On 18 November, historical work logs, optional product reports, standalone feature notes and their screenshots were removed from the working submission tree at the owner's request. Current results, limitations, essential setup rules and the complete restore record were consolidated into the required submission documents. This consolidation changes documentation only; no new application test/build result is claimed. Formatting, local-link checks, two-page PDF validation, archive integrity and private-file exclusion are checked at handover.

## Pre-deployment repository and packaging checks

The current tracked/unignored files contain no private environment/backup paths or matches for the inspected credentialed MongoDB URI, private-key and recognised GitHub token patterns. Environment profiles, backup YAML and archive remain Git-ignored. This is a limited pattern check, not a comprehensive secrets audit. Node 20.19.6 and npm 10.8.2 satisfy the declared engines. Docker is not installed in this terminal, so no local Docker build was attempted; the previously reported CI Docker success must be confirmed for the final pushed commit. No deployment was performed.

The documentation cleanup is still uncommitted at verification time. Commit/push it and verify CI and the Render deployed revision before sending the assessment. A documentation-only change does not itself change application runtime behaviour.

## Staging backup evidence update — 18 November 2026

The owner added a staging backup after the earlier development recovery exercise. The current local staging archive exists and passed a complete gzip checksum/read check; its size, modification time, SHA-256 and safe commands are recorded in the [operations handover](05_OPERATIONS_HANDOVER.md#recorded-staging-backup). The private configuration and archive remain outside Git/submission. No database writes or restore were executed for this documentation update. The owner subsequently reported successful restore. Independent read-only verification on 18 November found all nine source collection counts matching (16 documents) and equal document contents in six core collections. Activity parent links were intact. The staging snapshot contains no attachment records, and recovered application behaviour remains pending. The old development archive was removed by the owner during cleanup; its previously verified historical restore evidence is retained.

### Staging recovery verification scope

Counts and document equality were checked against current source data, not archive-extracted snapshot counts. No source or destination records were written by the verifier. One extra destination collection was left untouched. The actual terminal completion summary was not supplied; the resulting data—not a claimed unseen terminal response—is the independent evidence. The operations handover includes the comparison table and pending application/file checks.

## Exact CI run supplied by owner

[GitHub Actions run 44295057138](https://github.com/khawaja-Faizan/zartash-portal/actions/runs/44295057138) was supplied as the successful run on 18 November 2026. The owner previously confirmed the checks, smoke and Docker jobs were green. The repository is private; the unauthenticated web tool could not fetch the run, so its status/job results are recorded as owner-confirmed rather than independently inspected. Before sending, confirm that this run's head commit is the intended final submission revision; if later changes are pushed, include the corresponding successful run as well.
