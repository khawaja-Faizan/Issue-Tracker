# 06 — Delivery summary and AI disclosure

Candidate: Khawaja Faizan. Project: Zartash Secure Client Service Portal. Prepared 18 November 2026. Source/application baseline: `c7e447a` on `staging-branch`; identify the final documentation commit when sharing the completed package.

## Delivered scope

The application implements company workspaces, Platform Admin/Client User access, company-scoped request creation/retrieval, cross-company admin management, assignment/status changes, public conversations, private internal notes, readable history and scoped dashboard counts. Company isolation applies on the server, including direct URLs and file access.

Extensions include registration, admin client provisioning and single-use account activation, persisted notifications for both roles, per-client status boards with drag and non-drag controls, search/filters, reversible archive/restore, private image/document/video attachments, responsive navigation and Olive/Classic/Dark themes with preview/apply/cancel. Invitations require a working delivery channel; the existence of a provisioning feature does not establish SMTP delivery on the current hosting plan.

## Delivery and verification

The source has meaningful implementation, CI, troubleshooting and feature history. The owner reports the latest staging push and all CI jobs green; the local recorded `origin/staging-branch` reference matches `c7e447a`. The owner supplied [GitHub Actions run 44295057138](https://github.com/khawaja-Faizan/zartash-portal/actions/runs/44295057138) as green. Its private run details/head commit were not independently accessible; confirm its association with the final submission revision. Render’s deployed revision still needs to be recorded. Public staging login and health returned HTTP 200 on 18 November; the owner confirmed all three reviewer logins. Authenticated hosted workflow acceptance remains to be recorded.

A fresh full local pre-deployment check passed 143 tests (80 backend and 63 frontend), formatting, lint and production build on the current staging working tree. A 15-checkpoint Chrome run passed against the real local backend/disposable MongoDB, covering actual uploads, recorded WebM playback, PDF download, sessions, live notifications, private-note/file visibility, cross-company denial, themes, mobile layout and logout. Tests used disposable MongoDB, synthetic data and fake invitation delivery. Previous Chrome checks and later targeted UI-fixture checks are differentiated in the quality report. The fresh production dependency audit reported zero known advisories; five high-severity development-tooling findings remain. Docker was not available locally; its CI success is owner-reported.

A real logical backup/restore was performed by the owner from development into an isolated Atlas database. Read-only verification found all 36 documents counted as expected and no activity/file records without a parent request. Application-level recovery checks are still pending. Neither development nor staging was overwritten by this exercise. The owner subsequently reports creating a staging backup; its local archive exists and passed a gzip integrity check. Staging backup metadata and commands are now included in the operations handover, and the owner later reported successful isolated restoration. Independent read-only checks verified nine source collection counts and 16 documents in `zartash_restore_staging`, with equal contents in six core collections and intact activity parent links. The snapshot contains no attachment records; recovered application/file checks remain pending. The earlier development archive was later removed during owner cleanup; its historical recovery evidence remains documented.

## Important decisions

- JavaScript MERN modular monorepo: a small authenticated product did not justify microservices or a replacement architecture.
- Server-held sessions and company-scoped queries: browser navigation/filtering is not the authorization boundary.
- Transactional history/notifications/files: meaningful writes retain their related records together, requiring Atlas/a replica set.
- Persisted notifications with live hints: offline/reconnect recovery is based on durable records, not assumed message delivery.
- Private database attachments: avoids public uploads and ephemeral hosting disks; bounded sizes suit this assessment, while higher volume needs a storage/scanning plan.
- Archive instead of deletion: preserve customer service history and allow restoration of board organization.
- Explicit local profiles and separate hosted settings: branch names do not provide database isolation by themselves.

See the [two-page product/design note](03_PRODUCT_DESIGN_NOTES.pdf) for architecture, alternatives and trade-offs.

## Incomplete scope and limitations

Hosted invitation delivery is unverified and standard SMTP ports are blocked on Render Free. Password recovery, email/company ownership verification, MFA/SSO, service-level targets, customer confirmation/reopen workflows, general user administration and AI features are not delivered. File validation is not malware scanning. Higher-scale operation requires shared throttling/socket infrastructure, retention/monitoring decisions and performance work. Existing tooling audit findings and the bundle-size warning remain disclosed. See the quality and operations handovers for details.

The evidence does not certify a full penetration test, compliance, sustained performance, recovery-time guarantees or a completed hosted rollback exercise. Reviewer access to the private repository awaits their GitHub username/account email. Do not treat optional future AI proposals as delivered assessment scope.

## AI tools and verification

ChatGPT and Codex assisted with initial scaffolding, implementation/refactoring, architecture discussion, debugging, test cases, interface work, documentation and PDF drafting. No claim is made that all work was handwritten or that AI output is correct merely because it was generated.

Critical outputs were checked through executed lint/format/build commands, automated session/role/company-isolation and transaction tests, documented browser journeys and targeted UI checks. Release preparation inspected Git history and known sensitive paths/patterns. During recovery the owner ran backup/restore commands and fixed a destination-permission issue; the assistant independently queried counts/parent links read-only and documented the verification boundary. Live hosting, account and CI evidence is distinguished as directly checked, owner-reported or pending.

The candidate remains responsible for every submitted decision, explaining the system, demonstrating tests and responding to live controlled changes or troubleshooting. Raw private AI conversations are not included or required by the assessment. No AI feature operates in the current product; the proposed case-review assistant remains roadmap material.

## Plan and ownership

The proposed delivery sequence was seven days at an estimated 7–9 focused hours per day: discovery/planning; schema/authentication/isolation; ticket API/history/tests; frontend/dashboard; security/responsiveness; deployment/CI/recovery; then final verification and handover. It was subject to mutual agreement. No signed/agreed schedule, actual time log or employer-approved deadline was supplied during packaging. The candidate should state the actual agreed timeline and any deviations in the submission message; this packet does not invent retrospective approval.

Before sending: finish the hosted walkthrough, verify the deployed revision, confirm the supplied CI run matches the submitted revision, share reviewer credentials privately, arrange repository access and record the final package commit. Repository/IP/confidentiality terms are owner/employer matters; this packet does not assert that they were agreed.

## Final send checklist

- [ ] Complete the hosted workflow matrix in item 02 and record Render's deployed commit.
- [x] Exact successful CI run URL recorded: [GitHub Actions run 44295057138](https://github.com/khawaja-Faizan/zartash-portal/actions/runs/44295057138); success is owner-confirmed.
- [ ] Confirm the supplied run’s head commit matches the final submitted revision, or add the successful run for any later push.
- [ ] Obtain the reviewer’s GitHub username/account email, arrange appropriate private-repository access and confirm acceptance.
- [ ] Share the three reviewer passwords only through the agreed secure channel.
- [ ] Review, commit and push these documents; identify the final submission revision.
- [ ] State the actual agreed timeline/deviations and any remaining limitations.

Submit the repository link, staging login URL and documents 02–06 together with private credential delivery. No submission or message has been sent automatically. Keep environment files, connection configuration and database archives outside Git and outside the submission package.
