# Zartash Secure Client Service Portal

JavaScript MERN monorepo for company-isolated service requests, client/admin conversations and accountable progress.

## Required assessment submission

Repository: [khawaja-Faizan/zartash-portal](https://github.com/khawaja-Faizan/zartash-portal), private, assessment branch `staging-branch`. Reviewers need repository access; passwords and connection strings are shared separately through an agreed secure channel. CI evidence: [GitHub Actions run 44295057138](https://github.com/khawaja-Faizan/zartash-portal/actions/runs/44295057138), confirmed green by the owner. Record the final submitted commit and confirm it matches the CI run when sending.

| Item                       | Required document/evidence                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 01 — Source repository     | This README, complete application/tests, meaningful Git history and lockfile.                                           |
| 02 — Running demonstration | [Staging access, reviewer identities and walkthrough](docs/submission/02_RUNNING_DEMONSTRATION.md).                     |
| 03 — Product/design notes  | [Required two-page PDF](docs/submission/03_PRODUCT_DESIGN_NOTES.pdf).                                                   |
| 04 — Quality evidence      | [Executed results, security coverage and limitations](docs/submission/04_QUALITY_EVIDENCE.md).                          |
| 05 — Operations handover   | [Deployment, environment names, monitoring, rollback and recorded restore](docs/submission/05_OPERATIONS_HANDOVER.md).  |
| 06 — Delivery summary      | [Complete/incomplete scope, decisions, AI disclosure and final send checklist](docs/submission/06_DELIVERY_SUMMARY.md). |

These are the only maintained submission documents. `AGENTS.md` contains repository working instructions. The application/source baseline at preparation is `c7e447a`; subsequent documentation commits must be included in the final release reference. The owner reports green CI jobs and successful login for the three reviewer accounts; public staging login/health were independently reachable. Remaining hosted acceptance and access gates are disclosed in the documents.

## Setup and run

Use Node.js 20.19+ (22 recommended), npm 10+ and MongoDB Atlas or a local replica set. Standalone MongoDB does not support the application's transactions.

```bash
git clone --branch staging-branch https://github.com/khawaja-Faizan/zartash-portal.git
cd zartash-portal
npm ci
```

Create only the private API files `apps/api/.env.development` and `apps/api/.env.staging`. Configure a separate database URI and unique random 32+ character session secret for each. Do not overwrite existing files or commit them. No frontend environment file is required; the browser uses `/api` and `/socket.io` on the same origin.

| Required/local setting                          | Purpose                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `MONGODB_URI`                                   | Atlas URI including the chosen database; never publish it.              |
| `SESSION_SECRET`                                | Unique random value, at least 32 characters; different per environment. |
| `NODE_ENV=development`                          | Used for both local profiles; hosted services use production.           |
| `PORT=4000`, `WEB_ORIGIN=http://localhost:5173` | Local backend port and exact frontend origin.                           |
| `COOKIE_SECURE=false`, `TRUST_PROXY=false`      | Local HTTP settings; hosted HTTPS settings differ.                      |

The [operations handover](docs/submission/05_OPERATIONS_HANDOVER.md#configuration-names-only) lists all optional seed, SMTP and public frontend settings, plus local setup and hosting policy. Never put secrets in `VITE_*` variables.

```bash
# Run locally against development:
npm run dev:development

# Or stop that pair, then run locally against staging:
npm run dev:staging
```

Frontend: http://localhost:5173. API: http://localhost:4000/api. Health: http://localhost:4000/api/health. Vite proxies API/socket traffic to port 4000. Both profiles use these ports, so run one pair at a time. On this staging revision, the owner's `npm run dev` shortcut selects staging; explicit commands avoid ambiguity. Configuration selection is a script choice, not automatic branch detection.

## Demo data and account policy

For an intentionally selected synthetic review database, configure `SEED_ADMIN_PASSWORD` and `SEED_CLIENT_PASSWORD` and deliberately run `npm run seed:development` or `npm run seed:staging`. Seeding writes records and is never part of automatic startup/deployment. It preserves existing passwords, roles and activation state; it does not rename users or reset credentials.

Development email defaults are `admin@zartash.demo`, `client.a@zartash.demo` and `client.b@zartash.demo`. Optional `SEED_ADMIN_EMAIL`, `SEED_CLIENT_A_EMAIL` and `SEED_CLIENT_B_EMAIL` select distinct normalized identities. Actual staging reviewer accounts are listed in item 02; no passwords are stored there. Admin invitations require working delivery; local-only activation links require explicit opt-in and are forbidden in production. Registration does not verify email/company ownership.

## Application layout and behaviour

- `apps/web`: React, Vite and Ant Design; routes in `src/routes`, sessions in `src/auth`, shared Axios transport, scoped query caching and reusable board/attachment components.
- `apps/api`: Express/Mongoose; HTTP routes, middleware, models, audited services, session-backed authentication, sockets and insert-only seed scripts.
- `apps/api/test`, `apps/web/test`: API/configuration/socket and frontend DOM regression tests.
- `docs/submission`: the five required documents accompanying this source README.

Clients create/view requests and public comments/files within their organisation. Admins manage all clients, assignments, statuses, public replies and internal notes. Internal files inherit note privacy. Statuses are Open, In progress, Resolved and Closed; client acceptance/reopen and formal service-level targets are future work. Archive/Restore changes board organization without deleting records.

Company identity is enforced by the server from the current authenticated account, including direct URLs, list/dashboard queries, comments and files. Ticket changes/history, attachments and applicable notifications commit together. Notifications are persisted before live hints; offline recovery and unread ownership are supported. The interface includes filters, client boards, responsive navigation and Olive/Classic/Dark themes with preview/apply/cancel.

## Tests, formatting and build

```bash
npm run format:check
npm run lint
npm test
npm run build
```

Use `npm run format` to apply Prettier. `npm run test:smoke` separately exposes successful login, ticket creation and company provisioning; these cases already run inside `npm test`. API tests use disposable MongoDB, synthetic data and fake invitation delivery, never configured Atlas databases. First use may download a MongoDB binary and requires local process/listener permission. Frontend tests use jsdom/mocked transport rather than a deployed browser session.

The latest pre-deployment run passed 143 tests (80 backend, 63 frontend), formatting, lint, production build and 15 actual-backend Chrome checkpoints using disposable data. The production dependency audit reports zero known advisories; five high-severity development-tooling findings remain disclosed. Execution scopes, CI evidence and warnings are maintained in item 04. GitHub Actions defines checks, a Docker build and the dedicated smoke job; a workflow definition alone is not a successful remote run.

For hosted deployment, build with `npm ci && npm run build`, then `npm start`. In production one Express service serves the frontend build, API and sockets; production variables come from the host, not local files. Full deployment, security, backup/restore and rollback instructions are in item 05.

## Source confidentiality

Environment files and `backups/` are ignored. Keep private archives, activation tokens, sessions and real customer data out of Git. The limited recorded history/path checks are not a comprehensive credential audit. Reviewer repository access, permitted use and IP terms must be arranged with Zartash; no prior agreement is asserted here.
