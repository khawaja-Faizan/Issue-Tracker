# Zartash design system

## Direction: composed service workspace

Use warm neutral surfaces, deep ink navigation and a restrained evergreen/teal brand. The original identity combines a compact Z monogram, precise uppercase metadata and editorial page headings. The focus is request triage and transparent client communication; avoid decorative imagery, gradients and invented analytics.

## Foundations

- Primary: `#156c63`; hover `#10564f`; pale tint `#eaf4f0`.
- Navigation/ink: `#172d2a`; body text `#243b37`; muted text `#62736d`.
- Canvas: `#f5f6f2`; surface: `#ffffff`; border: `#e1e6df`.
- Status: Open blue `#2563a1`, In progress amber `#99621b`, Resolved green `#267456`, Closed slate `#63736e`.
- Priority: Low slate, Medium blue, High burnt orange, Urgent red. Include written labels and distinct icons, not color alone.
- Typography: native system sans-serif for reliable loading; page headings 28–32px/650, body 14px, metadata 11–12px. Ticket identifiers use monospace.
- Spacing: 4px base; 8/12/16px controls, 20/24px panel gaps, 32px desktop page padding and 18px mobile padding.
- Corners: 8px controls, 12px panels, 16px feature panels. Thin borders with restrained shadows on elevated surfaces.

## Components and patterns

`theme.js` centralizes Ant Design tokens. CSS variables supply matching custom surfaces and chart colors. `PageHeader`, `MetricCard`, shared loading/error/empty states, status/priority badges and `TicketTable` keep pages consistent. `DashboardCharts` uses responsive SVG plus readable legends/counts; no chart-only data or new chart dependency is required for these simple distributions.

The desktop sidebar remains visible; smaller screens use a header menu button and Drawer. The header contains breadcrumbs, admin business context and a profile dropdown. Context is explicitly labelled and has an All Clients reset. Persist context in per-tab session storage, reset queue filters when it changes, and clear it when identity changes. Clients never get an organisation selector.

## Interaction and accessibility

Keep transitions at 180ms, use small page entrances and disable animation for `prefers-reduced-motion`. Show clear keyboard focus, labelled form controls, semantic headings, actual links for ticket navigation and text beside chart/status colors. Drawers/dropdowns use Ant Design keyboard behavior. Provide a touch-friendly mobile request list instead of relying solely on a wide table.

Loading skeletons preserve panel structure. Errors include a retry where the operation can be repeated. Empty states distinguish no requests from no filter matches. Disable pending mutations and use a synchronous submission lock for forms to prevent double submissions.

## Data integrity

All metrics come from scoped API queries. Charts and request queries include the selected business in their cache keys. Never reuse prior-business placeholder data during a switch. Counts, pagination and grouped aggregates share one server-derived scope. Clients cannot select another tenant through query parameters. No invented trend, SLA, response-time or notification values are displayed.

## Reduced-motion implementation

`design/DesignProvider.jsx` listens for changes to `prefers-reduced-motion` and disables Ant Design's `motion` token as well as optional CSS transitions. This avoids leaving library dropdowns in unfinished entrance states when CSS animation alone is disabled. Essential controls retain their final visible layout in either preference.

## Admin naming

Use **Client/Clients** for a customer organisation in the admin interface and **User/Users** for the people with accounts in that client workspace. Use “Client name”, “Create client”, “All Clients” and “Client context” consistently. Public company registration retains its existing terminology, and stored customer names are not automatically renamed. Technical organisation models and API field/path names are unchanged.

## Olive, Classic and Dark appearance

Use the same component layouts in all three themes. Olive preserves the existing identity; Classic uses blue/white surfaces and navy navigation; Dark uses dark surfaces with lighter text and semantic status accents. Custom components and SVG charts must use semantic CSS variables, while Ant Design controls use the matching `theme.js` palette. Avoid fixed page colors or changing status meaning between palettes. Keep navigation foreground tokens separate from surface text.

Signed-in users open Theme through Profile menu → Settings, with section navigation on the left and a draft preview plus Apply/Cancel on the right. Public account pages retain the compact Appearance selector. Browser-local selection persists through logout and synchronizes across tabs, independently of user/organisation context. See [theme behavior and maintenance](THEMES.md), including first-paint restoration, static messages and reduced-motion handling.

Client request boards reuse semantic surfaces/status colors, card controls and scoped data. Keep the desktop sidebar toggle reachable and maintain mobile navigation, column scrolling and a non-drag status action. See [board conventions](CLIENT_BOARD.md).
