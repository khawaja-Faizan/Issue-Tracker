# Assessment submission preparation — 18 November 2026

Prepare the six deliverables from section 6 of the assessment in order. The product scope, engineering requirements and live ownership review also apply; extra features do not substitute for required evidence.

| Item | Required deliverable                                                                  | Preparation state                                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01   | Source repository: complete code, meaningful history, README, setup and test commands | In preparation on local staging; latest dev changes merged locally without a commit. Final commit, push and reviewer access remain owner actions.  |
| 02   | Running demonstration: HTTPS staging URL and Admin/Company A/Company B credentials    | Prepare next; verify the actual hosted release and send passwords securely.                                                                        |
| 03   | Product/design notes: 1–2 pages                                                       | Prepare after item 02; the long product PDF is supplementary.                                                                                      |
| 04   | Quality evidence: results, isolation tests, limitations                               | Existing local evidence available; refresh and bind it to the submission revision. Remote CI result remains unverified.                            |
| 05   | Operations handover: deploy, configuration names, monitoring, restore and rollback    | Existing runbook and isolated development restore evidence available; reconcile final hosting instructions and document remaining recovery checks. |
| 06   | Delivery summary: complete/incomplete, decisions, AI use and verification             | Prepare last so it accurately reflects items 01–05.                                                                                                |

See [submission package](SUBMISSION_PACKAGE.md) for evidence links and final delivery gates. Do not mark future items complete while preparing item 01.

## Final gates

- Source changes are reviewed, committed and pushed to the intended assessment branch.
- Reviewer access to the private repository is confirmed, without making credentials public.
- CI checks have actually passed for the submitted commit, including the Docker job if retained.
- Hosted HTTPS admin/client journeys and Company A/B isolation have been checked against the submitted release.
- Required 1–2-page notes, quality evidence, operations handover and AI disclosure are provided.
- At least one isolated restore is documented; identify which application-level checks remain pending.
- Known limitations and any delivery-plan deviations are disclosed honestly.
- The owner can explain the architecture, access control, deployment, recovery and troubleshooting in the live review.

A distinctive AI feature is a roadmap proposal, not a mandatory submission requirement. Do not hold the required package hostage to optional expansion or claim that proposed work has been delivered.
