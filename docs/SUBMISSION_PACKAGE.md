# Zartash assessment submission package

Prepared against section 6 of **Zartash Technical Project Lead Practical Assessment — Revised**. This index distinguishes prepared local evidence from completed external delivery. Current preparation is focused on **item 01**; items 02–06 will be assembled with the owner in sequence.

## 01 — Source repository

- Repository: [khawaja-Faizan/zartash-portal](https://github.com/khawaja-Faizan/zartash-portal).
- Assessment branch: `staging-branch`.
- Setup, application behaviour, seed policy and verification commands: [README](../README.md).
- Environment variable names and local profile selection: [local environments](LOCAL_ENVIRONMENTS.md). Only `.env.development` and `.env.staging` are active private local API files; the frontend needs neither a secret file nor database credentials.
- Runtime: JavaScript/JSX MERN monorepo; Node 20.19+ (22 recommended), npm 10+, MongoDB Atlas or a replica set. Root workspace scripts coordinate frontend/backend installation and checks.
- History: existing commits cover the initial implementation, CI checks, themes/boards, attachments/notifications and deployment diagnostics. The source preparation brings in the two later dev commits for environment profiles and the thumbnail fix/documentation, preserving staging-specific diagnostics.
- Sensitive paths: local checks found no tracked environment-secret files or backup directories in the current index or reachable local branch history. These checks do not prove the absence of every possible embedded credential or any inaccessible remote history.
- Private backups and `backup.yml` stay outside the repository. Only the sanitised [restore evidence](RESTORE_EVIDENCE.md) is included.
- Release validation: record the executed results below and in [verification](VERIFICATION.md); do not infer a GitHub success from a local pass.

### Reviewer commands

After obtaining repository access:

```bash
git clone --branch staging-branch https://github.com/khawaja-Faizan/zartash-portal.git
cd zartash-portal
npm ci
```

Create the private API profile files using the variable reference, provide a separate review/development database and session secret, then run `npm run dev`. Seed only a deliberately selected synthetic database with `npm run seed:development`; no automatic seeding occurs. The database must support transactions. Tests do not require Atlas credentials:

```bash
npm run format:check
npm run lint
npm test
npm run build
npm run test:smoke
```

The smoke cases also run inside `npm test`. In CI the smoke job is separate for visibility. Tests use disposable MongoDB and fake invitation delivery, not the configured databases. Docker is a separate CI job; a local production build does not prove the container builds.

### Preparation results

Local preparation on 18 November 2026:

- Node `20.19.6` / npm `10.8.2` meet the declared runtime requirements.
- Formatting, lint and production frontend build passed. The existing large JavaScript chunk warning remains (about 1.35 MB / 429 KB gzip).
- Complete `npm test` run passed: **143 tests** (**80 backend**, **63 frontend**). This includes the three critical-workflow smoke cases; they were not redundantly run a second time.
- All relative links in the four setup/submission documents resolve locally; no merge conflicts or whitespace errors were found.
- Known-pattern scan: 244 reachable historical file blobs plus tracked working-tree text; no credentialed MongoDB URIs, private keys, recognised GitHub tokens or AWS access-key patterns were found. This limited scan is not a complete security audit.
- Environment profiles, backup connection configuration and database archive are ignored/untracked. No configured Atlas database was used by release tests.
- Docker is unavailable in this terminal, so the container job must be verified through GitHub Actions or a Docker-enabled machine.

Final submission commit and remote CI links have not yet been recorded. The merge is intentionally uncommitted for owner review; do not submit the earlier staging commit as though it contained these changes.

### Item 01 completion gate

- [x] Combined local staging code and README checks completed.
- [ ] Final changes reviewed and committed; exact final commit recorded.
- [ ] Staging branch pushed and remote contents confirmed.
- [ ] Zartash reviewer access to the private repository confirmed. Owner does not yet have the reviewer’s GitHub username/account email; obtain it and send a read-access invitation, then confirm acceptance.

## 02 — Running demonstration

Prepare next: actual HTTPS staging URL, three role/company identities, a short demo journey and securely supplied passwords. No passwords belong in this index. User-reported hosting progress is not independently verified acceptance evidence.

## 03 — Product and design notes

Prepare a concise **1–2-page** document covering requirements, assumptions, workflows, architecture and technology decisions. Existing [product notes](PRODUCT.md) and [architecture decisions](ARCHITECTURE.md) are inputs. The [long product overview PDF](reports/Zartash_Portal_Product_Overview_and_Future_Vision.pdf) is supplementary and does not replace this requirement.

## 04 — Quality evidence

Prepare from [verification](VERIFICATION.md): executed results tied to the submitted revision, explicit cross-company denial/internal-note tests, known limitations and the actual remote CI result. Distinguish local synthetic tests, UI fixture checks and deployed acceptance tests.

## 05 — Operations handover

Prepare from [operations](OPERATIONS.md), [environment names](LOCAL_ENVIRONMENTS.md) and [restore evidence](RESTORE_EVIDENCE.md). The isolated development restore has verified counts/relationships; recovered application login, attachment opening and role/isolation checks remain pending. Include actual hosting steps, health/logging, rollback and recovery boundaries.

## 06 — Delivery summary

Prepare last: delivered and incomplete scope, important decisions/trade-offs, AI tools used and how critical outputs were reviewed and verified. Include the owner’s actual timeline/deviations and remaining live-review responsibilities; do not invent prior approval or a successful external check.
