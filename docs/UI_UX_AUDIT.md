# Zartash UI/UX audit and implementation plan

## Existing journeys

Clients sign in, review their company dashboard, filter a basic request list, create a ticket and read public activity. Administrators use the same shell to manage tickets, assign active admins, change status and write public/internal notes. Authentication, server-side company boundaries and transactional activity history already work and remain authoritative.

## Findings and priorities

| Priority | Problem                                                                      | Implementation                                                                                                |
| -------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| P0       | Admins cannot focus the dashboard and queue on one business                  | Searchable business context in the header, persisted in tab session storage, validated/scoped API queries     |
| P0       | Lists have only a status filter, no search, priority, assignee or sorting    | Validated server-side filters with pagination and count isolation; clear filter/reset actions                 |
| P0       | Company changes can leave stale charts/tables visible                        | Include selected company in every relevant React Query key; remount queue filter state on context changes     |
| P1       | Generic shell and oversized sparse cards weaken hierarchy                    | Original ink/teal design, compact KPIs, stronger typography and structured page headers                       |
| P1       | Mobile sidebar collapses without a clear reopening control                   | Accessible mobile drawer, visible menu toggle, persistent desktop navigation                                  |
| P1       | No visual status/priority distribution or business comparison                | Accessible SVG charts built from scoped backend aggregations; text legends and zero-data states               |
| P1       | Form labels provide little guidance and pending actions permit repeat clicks | Field descriptions, clear validation, explicit disabled/pending states and submission locks                   |
| P1       | Ticket detail actions and activity lack hierarchy                            | Two-column detail/action layout, public/internal labels and readable chronological timeline                   |
| P1       | Loading uses a large spinner; empty states lack useful next actions          | Reusable skeletons, contextual empty states, focused errors/retries and success feedback                      |
| P2       | Styling is scattered and external font import adds a network dependency      | Central Ant Design tokens, CSS design variables, system typography and reusable primitives                    |
| P2       | Motion, focus and chart accessibility are not specified                      | 180ms transitions, visible focus, reduced-motion overrides, keyboard-safe navigation and textual chart values |

## Implementation stages

1. Audit and document the design system; extend validated read-only API filters and dashboard aggregates with isolation tests.
2. Build theme primitives, admin business context, responsive shell and profile menu.
3. Implement scoped dashboards/charts, enterprise request table, request form and detail/activity experience.
4. Add client/admin/context/filter regressions; run formatting, lint, complete tests and production build. Inspect desktop/mobile rendering if local browser infrastructure is available.

## Boundaries

Keep React/Vite/Ant Design, Axios, React Router DOM, TanStack Query, Express and Mongoose. Do not seed or modify the configured Atlas database during verification. Retain the four existing statuses/priorities and role rules. Use real counts without invented trends, SLA metrics or live notifications. This work targets the existing local repository; hosting and production deployment remain separate operational work.

## Implemented outcome

The client/admin journeys now share a responsive ink/teal shell, breadcrumbs, profile menu, skeletons and consistent feedback. Admin business context is persisted per tab and included in scoped query keys. Lists support backend search/filter/sort/pagination and switch to request cards on mobile. Dashboards show real status/priority/business distributions. Request creation and management actions have pending locks, and public/internal activity stays governed by the existing API rules.

Implementation verification caught and fixed an unavailable icon import, ambiguous icon-bearing button names, a reduced-motion popup issue and an initial search-debounce pagination race. The final check counts and browser evidence are recorded in `VERIFICATION.md`. A formal assistive-technology/accessibility audit and deployed HTTPS verification remain separate follow-up work.
