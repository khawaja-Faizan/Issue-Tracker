# Product requirements — MVP

## Problem and purpose

Business clients need a single portal for service requests and progress; internal staff need a consolidated queue. Customer data must remain isolated between organisations.

## Personas

- Client User: signs in, creates a request, views own organisation's requests, status/public activity and adds public comments.
- Platform Admin: sees all organisations' requests, assigns to an active admin, changes status, writes public or internal notes.

## Acceptance criteria

1. Two organisations and three seeded accounts are available.
2. A client can create and view tickets with title, description, priority, status, timestamp.
3. Admin can view and manage tickets across organisations.
4. Status changes and notes appear in activity history.
5. Dashboards show scoped totals and status counts.
6. Client B cannot read Client A ticket by listing, dashboard or direct ID access.
7. CI checks, operational documentation and repeatable setup are provided.

## Explicit assumptions

- Clients can view all tickets from their own company, not only personally created tickets.
- Client users can add public comments within their company; status and assignment remain admin-only.
- Admin assignments target other active platform admins; no staff role was specified.
- Public notes appear in client history; internal notes never appear in client history.
- Workflow statuses are open, in_progress, resolved, closed; any admin transition allowed.

## Out of scope

Password reset, file attachments, SLA tracking, general real-time chat, AI triage, billing and general user administration. These can be considered later.

## Business success hypotheses

- Reduced manual follow-ups via self-service ticket status.
- More consistent service operations through a shared admin queue.
- Higher transparency and customer trust through recorded history.
  These outcomes are not yet measured or validated with actual customers.

## Account and notification expansion

Public company registration, admin company provisioning with single-use activation, persisted live admin notifications and client/admin ticket conversations are implemented. Email ownership/business identity verification remains unimplemented and explicitly disclosed. Detailed policy and boundaries are in `ACCOUNTS_NOTIFICATIONS.md`.
