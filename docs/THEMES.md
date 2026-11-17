# Appearance themes

The portal supports **Olive** (the existing warm neutral/teal identity), **Classic** (blue and white with navy navigation), and **Dark** (dark surfaces with readable teal accents). Layout, routes, permissions and ticket workflows stay consistent across themes. Status and priority retain their semantic colors, written labels and icons.

## Using appearance

Open **Profile menu → Settings → Theme** in the signed-in workspace. The left navigation contains Theme; the main panel offers three named theme choices and a miniature workspace preview. Choosing a theme updates only the preview. **Apply theme** updates the portal and saves the preference; **Cancel** restores the current choice. Preview illustrations are explicitly labelled and contain no live request metrics. Settings is protected by the existing session guard and available to both client users and admins.

Login, Register and Activate Account retain a compact Appearance selector that applies immediately. Applying a theme updates custom surfaces, charts, forms, tables, conversation cards, dropdowns, drawers and subsequent success/error messages. Olive is the default; no automatic system-dark preference overrides the explicit selection.

The preference is stored as the palette ID under `zartash.theme` in localStorage. It persists across reloads and logout, and synchronizes across tabs on the same origin. It is a device/browser preference, not an account setting, and does not synchronize between devices. No identity, token or organisation data is stored with it. Invalid values fall back to Olive; restricted/full storage still permits changes within the current tab. Clearing storage in another tab restores Olive.

## Implementation

- `apps/web/src/style.css`: semantic custom colors (`--surface`, `--text`, `--brand`, status colors and navigation colors) scoped to `html[data-theme]`. Keep text on dark navigation separate from body text; replacing every white/ink literal with one variable breaks contrast.
- `apps/web/src/design/theme.js`: matching Ant Design palettes with `defaultAlgorithm` for Olive/Classic and `darkAlgorithm` for Dark. Keep these library tokens aligned with the CSS palette when modifying colors.
- `ThemeContext.js`, `DesignProvider.jsx`: allowlisted IDs, safe persistence, cross-tab listeners, synchronous pre-paint CSS updates and library theme configuration. Listener cleanup prevents duplicate subscriptions under React StrictMode.
- `apps/web/src/pages/Settings.jsx`: a browser-local draft, theme cards, isolated preview using `themePalettes`, apply/cancel feedback and responsive settings navigation. Drafts are discarded when leaving Settings; a cross-tab applied preference refreshes the current preview.
- `ThemeSelector.jsx`: a labelled shared selection control with palette swatches; color is accompanied by each theme's name.
- `apps/web/public/theme-init.js`: small external script applied before React mounts. It restores the palette for initial page paint without requiring inline scripts under the production Content Security Policy. Its allowlist/storage key must stay aligned with the context; tests exercise its actual source.
- `DesignProvider.jsx` also configures Ant Design's supported [`holderRender`](https://ant.design/components/config-provider#configproviderconfig) for existing static `message.success/error` calls. Those messages otherwise render outside the root theme context. The configuration is refreshed on preference changes and removed on unmount.

Theme changes update the document before paint so CSS surfaces and library controls stay aligned. Reduced motion is independent of appearance: the provider respects `prefers-reduced-motion`, including changes while open, and CSS disables optional transitions. No theme animation is forced on users requesting reduced motion. No additional application dependency is required.

## Verification

`apps/web/test/settings.test.jsx` checks preview isolation, apply/persistence and cancellation. Portal tests verify profile navigation, admin/client direct access and anonymous redirects. `apps/web/test/themes.test.jsx` checks selection/persistence, native color scheme, tab synchronization, invalid/blocked storage, unrelated storage events, reduced motion and the pre-React bootstrap. Run it with:

```bash
npm run test -w apps/web -- test/themes.test.jsx test/settings.test.jsx
```

Browser review includes sampled text contrast in each palette, with stronger notification count, empty-state, input hint and table header colors. At narrow widths, breadcrumbs truncate without hiding account controls and the status chart stacks its legend. See `VERIFICATION.md` for executed checks and browser evidence. Theme DOM tests do not replace browser layout/contrast or deployed HTTPS verification.
