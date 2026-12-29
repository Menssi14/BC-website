# Broch Custom — mandatory UI design and interaction contract

**Owner direction, December 22, 2026:** one distinctive, professional, minimal, phone-first Broch Custom workspace. Maintain its identity across Customers, Orders, Office, Sales, Inventory, Admin, Calendar, Guides, and future modules. This is a development contract, not a suggestion to redesign the app. A screen can use the correct green and still be wrong if its typography, hierarchy, density, or interaction model feel like a generic mobile template.

## 1. Source of truth and reference anchors

The current main branch is authoritative for **working functionality, records, routes and requested feature changes**. The approved original assets and these rules are authoritative for **visual identity**. A recent AI-generated layout is not automatically an owner-approved style. Do not roll back newer business features merely to recover an older appearance.

Before implementing a UI request, inspect the nearest existing working component, its CSS, and these reference sources. The pre-Phase One visual baseline is GitHub commit [5cc7adcf](https://github.com/Menssi14/BC-website/tree/5cc7adcf4597c58f251f39f9d046549edba1dd29), especially the compact Customer directory and profiles. The December 21 compact-profile implementation is [9c6f8f36](https://github.com/Menssi14/BC-website/commit/9c6f8f365a7394762feade22139804fb0ad56d5e). They are **visual and interaction references, not branches to restore**.

| Need | Existing Broch reference / what to reuse |
| --- | --- |
| App section heading, list, search, add, Done | `office.html` / `orders.html`: `cxMount`, `.cx-head`, `.cx-directory-title`, `.cx-head-actions`, `.cx-icon`, `.cx-invoice-add`, `.cx-person`. |
| Compact detail view and horizontal tabs | `cxShow` and `assets/customer-profile.css`: `.cx-profile-top`, `.cx-profile-tabs`, `.cx-info-row`, `.cx-work-row`. |
| Secondary menu by holding a title | `assets/customer-profile-actions.js` (Customers heading); Office's `emWireAdminHold` (Office heading); invoice/order hold handlers. Keep their gesture semantics rather than inventing menus. |
| Creation/edit form | Existing Orders wizard / invoice editor: `.ivm-f`, `.ivm-lbl`, `.email-to`, `.cx-field`, `.cx-primary`. Adapt one existing field, not an entirely new visual system. |
| Confirmation and transient feedback | Existing `appConfirm`, `appPrompt`, in-app toast/status, original overlays and focus handling. No browser alert/confirm/prompt. |
| Office menu and guide icons | Pre-Phase One `.office-tool`, `.office-guide-icon`, `.eo-ico`, `.eo-t`; Master Folder's in-app navigation rows. |
| Public-site identity | Original homepage wordmark, service surfaces, approved fonts, `assets/brand/palette.json`, primary logo pair, `docs/BRAND-KIT.md`. |

Find the latest equivalents first; extract a shared component if appropriate. Do not duplicate hundreds of lines or add a UI framework for one screen. No new logo, tailwind theme, independent style sheet of invented tokens, template dashboard, or operating-system imitation without an explicit owner request.

## 2. Brand is non-negotiable

Use the actual source files in [the master manifest](../assets/brand/manifest.json) and [brand kit](BRAND-KIT.md). Load `/assets/brand/fonts/fonts.css` in independently embedded/new documents when they do not inherit the approved fonts.

| Role | Default for the working app |
| --- | --- |
| Display / main page title | Schadow Black Condensed (CSS family `Schadow`), normally 28–30px, weight 400; actual titles should be visibly Schadow, not Teko, a system heading, or a substituted condensed font. |
| Control / row / field / ordinary copy | Teko, normally 18–20px (record names about 21–23px), 400/500; use the existing readable scale. Supporting captions 12–14px only when secondary. |
| Signature | Vintage Signature only for the established expressive/loading identity when relevant. Never use it for controls. |
| App background | `--cream: #F7F1EC`; raised/current list surface `--note: #FFFDF5`. Preserve the existing theme variables instead of hardcoding new colors. |
| Main action and heading | `--green: #1F4D3E`. Primary action is forest green with cream text; secondary is quiet, outlined, or text. |
| Body ink | `--burgundy: #4A3424` (legacy name for brown ink). |
| Accent | `--pink: #B28B5B` (legacy name for gold). Use sparingly for an eyebrow, rule, or chevron; not low-contrast essential information. |
| Operations | `--red: #6D2124`, `--orange: #E8722C`, `--amber: #E0A82E`, `--go: #3C8C5A`. Preserve semantic status, garment colors, swatches and artwork. |
| Border and elevation | Existing `--line`, `--line-strong`, `--shadow`, `--shadow-hover`. Thin warm separators, minimal shadow. About 12px control corners and 18–22px major panels; no heavy shadows or gratuitous capsules. |

The public website has its own approved forest/paper/sand colors; QR and business cards have their documented brown/cream/gold composition. Do not replace them with the app palette, or introduce public textures into every utility screen. Utility pages should remain clean cream and green. Do not redefine theme or dark-mode scope without an owner instruction; new components must honor the correct existing theme and not accidentally recolor other surfaces.

**Logos:** use original Logo Dark on light backgrounds and Logo Light on dark surfaces, exactly as supplied; pine is a small secondary/navigation icon. Do not typeset a new logo, trace it, alter its colors or proportions, or paste a logo into every workspace header. The small existing BROCH CUSTOM eyebrow and Schadow section name are sufficient on working screens. Public presentation surfaces retain approved artwork and textures.

**Optional appliqué detail:** the thin inset dashed seam of the approved Tools Fonts loader and homepage Branding & training panel is a reusable brand motif. Use it sparingly on suitable framed presentation surfaces, about 9px inset with a 1px dashed line in a muted existing brand color. Do not add stitching to every card, control, or list or use decorative solid top/side accent bars. Keep functional borders, separators, status indicators, and existing textures intact. Regional branded text always spells out Rio Grande Valley (see [brand kit](BRAND-KIT.md)).

**Icons:** use the established restrained monochrome outline style (typically 20–24px glyph, about 1.8–2 stroke, existing inline icon sources); visual size may be small but hit area should be at least 44×44 CSS px. No emoji, filled clip-art, decorative colored tiles, repeated badges, or duplicate arrows. Keep existing approved guide icon paths and center them.

## 3. Screen anatomy: native-feeling, not a generic phone template

Think of all workspaces as parts of **one Broch Custom app**, not separate mini-sites. Preserve familiarity, reduce taps and clutter, and make every element serve an operational purpose.

### Header

- Left: existing short brand eyebrow where appropriate, then a single Schadow screen title; for detail screens use the simple existing back action/record name. The same title must not be repeated below the header.
- Right: only useful frequent actions. Follow the Customer directory reference: small outline search icon; one clear forest-green plus for creation (existing `.cx-invoice-add`, roughly 52px square / 14px radius); quiet Done/back. A contact/message shortcut uses a small outline icon, not a large competing card.
- Avoid cramming a new toolbar inside another toolbar. When width is tight, relocate secondary settings to a hold menu. Maintain touch targets, alignment, and readable text instead of shrinking controls.
- Search is collapsed by default behind the magnifying-glass icon unless the current owner request says otherwise. Expand the existing search field on tap, focus it, clear/collapse correctly, keep the same search behavior and result counts. Do not add a permanent oversized search bar by default.

### Lists and detail

- Default to simple flat, scannable rows, warm cream surfaces and thin separators. One name or business per Customer row; optional essential state only, one directional chevron. Alphabetical group label where useful. A tap opens the record.
- Keep the compact profile as the reference: visible record name, quiet Edit, Contact customer, and tabs **Details / Orders / Invoices / History**; details and orders/invoices show their own information only. Actions to create related records belong in their relevant tab.
- For tabs, use the established compact underline/selected-text treatment (`.cx-profile-tabs`). Avoid introducing rows of pill buttons, giant segmented-control tiles or repeated headings below tabs.
- Keep record-heavy Inventory, Sales, Orders and Admin lists compact. Group rows by meaningful data, not decorative cards around every field. A grid or desktop split pane can be justified by a specific comparison/workflow; it should not force cards or dashboard chrome onto mobile.
- Keep counts, amounts, due dates and required warning labels legible, adjacent to the record they describe. Prefer one meaningful balance or status to decorative KPIs. Do not add filler descriptions, eyebrow badges, hero sections, welcome messages, illustrations, gradients, or statistics users did not ask for.
- Default mobile layout is a single-column vertically scrollable flow. On wider screens increase useful reading/comparison space, not decorative padding. Keep the same actions and record details on both.

### Navigation and taps

- Preserve existing bottom navigation exactly during Phase One. Phase One is improving the requested workflows and consistency; Phase Two is organizing the unified app into four bottom sections, **only when the owner directs it**. Do not invent the four labels, change route mappings, migrate sections, or introduce a fifth navigation bar on your own.
- Keep explicitly requested Customers / Shop / Sales organization, but do not add an intermediate launcher when a folder has only one destination unless the owner specifically asks. A primary section should open its work directly rather than make the user tap a section, then an "Open [section]" button, then a third menu.
- Tap = open/select; an open action must not implicitly advance an order, delete a record, send a message, charge a card, or change stock. A tab switch must preserve unsaved work or deliberately ask about it.
- Secondary options: **NO THREE-DOT/ELLIPSIS/OVERFLOW BUTTONS, anywhere.** Hold the natural heading, tile, or record (~650 ms). Existing examples: hold "Office" for Admin; hold "Customers" for its options; hold an order for lifecycle actions. Keep the hold cancellable on early release, movement, leaving, scrolling or cancellation. Offer keyboard/assistive access without extra visual chrome and an accessible name. Tap outside/Escape to dismiss, restore focus. Long-press opens only options, not automatic destructive actions.
- Preserve deliberate confirmation for deletion, messages, money, stock reconciliation, and other consequential changes; use the original in-app review. Customer deletion belongs behind Edit, not a new destructive hold shortcut. Invoice hold actions still require an explicit deletion confirmation. Do not change data semantics in the name of a prettier UI.
- Use one chevron only on rows that navigate. Do not turn every item into a button, fold active primary tasks into a maze of disclosures, or use swipe as the only way to access essential controls.

### Forms, interaction and workflows

- Use existing form field hierarchy, restrained border, comfortable controls, labeled inputs, consistent menu/dropdown treatment. Show fields only when relevant. Keep dropdown choices in the existing app pattern instead of browser modal alerts or unrelated custom menus. Keep the keyboard, focus, validation and error states usable on Android and iOS.
- The regular Orders garment, material and color pickers accept arbitrary typed values. Keep the actual input elements and scroll pane mounted while typing, including mobile keyboard and composition input. Refresh dependent size/placement visibility in place; do not rebuild the wizard on input or discard selected sizes until an unsized garment is committed. Keep predefined choices and the existing validation. Regression: `node tests/order-item-inputs.cjs`.
- **Orders** offers a regular structured order form and an **AI** shortcut for notes and attachments. The shortcut supports dictation where the browser provides it and direct saving with no model call. AI order capture uses information already provided: one Save review, no required customer or missing optional details. Incomplete garment information becomes a READ notes order, not a forced form or interview. A subsequent prompt remains usable; a failed unsaved prompt is restored for editing, and only a genuine rate limit applies a timed wait. Photos attach through normal order storage. Preserve READ warnings on notes orders, including existing records. Ordinary structured orders still validate necessary sizes and preserve app-specific services.
- Keep confirmed customer identity separate from order titles; no forced contact creation for a one-off message. Saved customer messaging and unsaved quick-message recipient entry are separate requirements. A message icon that only opens the saved-customer picker is **not** completion of direct recipient entry; keep explicit send review and do not create a customer merely to send.
- Keep Sales and payments connected to real invoices, inventory and purchase flows connected to actual records. Use existing server routes, confirmation rules, payment calculations, and retry/reconciliation logic; never invent a reassuring success state. Keep daily work functioning offline/without AI where supported. See [Architecture](ARCHITECTURE.md) and [Automation](../AUTOMATION.md).
- Preserve original invoice print layout, QR reliability/design, and user-facing links. The [QR standard](QR-DESIGN.md) is separate and mandatory where relevant.

### Approved homepage opening (December 28, 2026)

The owner approved Revision 4 of the signature opening. The original fixed background and all its shading are sacred; update only the motion/artwork in `#brand-loader` using the master [Revision 4 SVG reference](../assets/brand/homepage-signature-v4.svg). The pine and pen-written wordmark start together and end together (2325ms). The owner subsequently removed the animated gold stitches and needle from the homepage opening; retain only the signature, pine and regional caption. The owner corrected the previous early-exit treatment: show the complete approved drawing on every actual homepage load, including cached visits and reloads, then exit when the page is ready (120ms final settle, 160ms fade). Keep the six-second failure escape, reduced-motion static mark and no replay on restored back/forward cache. Paint the normal hero wordmark and navigation pine from the exact original inline vectors so there is no blank or alt-text logo frame. See [Brand kit](BRAND-KIT.md) and `node tests/homepage-loading.cjs`. Use this same complete drawing, caption, and timing on `store.html` in light mode (original shop cream paper and forest-green artwork; no stitch, frame, or separate logo). Exit after the drawing and shop readiness; retain the shop's 8.5-second escape and local 3D readiness, with a small green spinner and actual byte progress for the preview. Do not apply this branded opening to Tools or other operational loaders. Validate both `node tests/homepage-loading.cjs` and `node tests/store-loading.cjs`.

### Approved Tools loading treatment (December 28, 2026)

The owner's approved loading motif is the **stitched loading line** in `tools.html` (Fonts results panel): the original forest fabric, inset dashed gold seam, gold diagonal stitches, paper-colored needle and honest processed count. Keep the original Logo Light and divider on desktop; hide the duplicate wordmark and divider on phones because the header already identifies Broch. Center the status row and stitch line on the compact phone panel. This is the permanent reference for future loading treatments, not authorization to redesign unrelated pages. The shirt store uses a matching forest fabric panel, exact Logo Light (including on phones because the startup overlay covers the header), Schadow heading and Teko status, with a restrained stitched line representing completed startup stages. The local 3D preview uses its actual downloaded fraction when known. Preserve the shop's existing readiness, failure escape and background 3D scheduling.

Use real loading states (connecting, known processed/total, ready, partial failure and retry). The needle can flex while waiting but the stitched length must never invent progress. No mandatory minimum animation duration or video asset; ready results replace the loader immediately. Pause decorative motion when hidden, support reduced motion and forced colors, retain the native accessible progress element, and never block controls. Preserve the existing homepage signature animation and File Share unless specifically requested. Validate changes with `node tests/font-loading.cjs`.

## 4. Pre-edit and release gate — mandatory for every UI change

The owner is not asking to become a software designer or project manager. A requested edit authorizes implementation and routine push/deploy; use good judgment. Do not request approval for every minor choice, but do not treat a small feature request as permission to redesign unrelated screens, expose secrets, or change business records.

1. **Read before editing.** Fetch latest main and read AGENTS, AI-GUIDE, this document, manifest and relevant architecture/brand/QR guides. Read the actual target component and closest existing reference. Name the reused file/class or reason it cannot be reused. Do not work from a stale file or a generic design generator.
2. **Define scope.** Say what behavior changes and what stays (existing title, layout, navigation, theme, records, actions, brand). Prefer the smallest fitting modification; separate functional acceptance from visual acceptance. Never interpret "upgrade" as a blanket redesign.
3. **Build from reference.** Make existing styles/shared components the default. Use a new shared component only if it implements a now-defined Broch pattern. Do not silently substitute fonts, icons or color tokens. If a novel visual decision is truly needed, show a small preview or retain the last approved treatment pending the owner's direction.
4. **Check actual rendering.** Before claiming visual completion, open the changed view with fictional data at 360px, 390px and 430px phone widths, tablet/desktop (e.g. 768px/1024px), and existing supported theme states. Use loaded local approved fonts, not a fallback screenshot. Compare actual before/after to the named Broch reference; verify header action fit, row density, alignment, readable text, scroll, focus, touch targets, keyboard form layout, and lack of clipping or horizontal overflow. Inspect meaningful empty, populated, loading, error and edit states; test long strings. Use a browser screenshot or accurate visual inspection, not just source review. Never save screenshots with real customer/employee/payment data in the public repo.
5. **Check functionality with mocks.** Exercise tap/hold/cancel and accessibility; verify preserved actions and records, validation, saved/unsaved messaging, invoice/stock behavior and state transitions where relevant. Run `npm run test:workspace` and targeted regressions; for QR changes run `npm run test:qr`. Add or extend a test when new logic is introduced. Never run real payments, customer messages, destructive actions or unnecessary paid model calls as tests.
6. **Release honestly.** Review a scoped diff against latest main, protect credentials and private data, commit and push permitted requested edits safely; verify deployed Vercel status separately. Report the actual change, tests and visual checks performed, whether the deployed build was verified, and any remaining blocker. If a renderer or live device is unavailable, say so; automated tests are not visual verification. Do not claim a generic new screen is approved just because a deploy succeeds.

### Final self-check

- Would this screen look like the same Broch Custom app with the logo/eyebrow covered, because the typography, rows, actions, layout and palette agree?
- Is it faster to complete the actual business task? Have we reduced clutter instead of adding a new UI layer?
- Could a previously existing user still find every action, using the same gestures?
- Is every new visible element necessary, and are no other screens changing?
- Are new functional changes covered by a regression test and the visual claim backed by a rendered comparison?

If not, revise the implementation before calling it complete. A recent commit is not a substitute for owner-approved visual continuity.
