# Broch Custom — AI master reference

Start here for any development or brand-design work. The owner wants one intuitive, distinctive, modular, low-cost Broch Custom business app. Latest GitHub main is authoritative for working functionality and records; the original master assets and the documented owner-approved visual patterns are authoritative for design. A recent AI-generated layout is not proof of owner approval. Do not rely on a stale download, generic mobile template, or unofficial brand recreation.

**Do not make the owner manage the code or restate the same design preference every time.** Work as a continued developer: read the actual app, follow its appearance and interactions, implement the requested feature, verify it, and push the requested safe changes. If the task is a small edit, preserve everything else.

## Read in this order
1. [AGENTS.md](../AGENTS.md) — permanent owner instructions.
2. **[UI design and interaction contract](UI-DESIGN.md)** — mandatory visual baseline, exact design tokens, actual app component references, phone and desktop acceptance checks, navigation and long-press rules. Read this before touching a screen; don't just skim the palette.
3. [Architecture](ARCHITECTURE.md) — module responsibilities, current implementation status, and future boundaries.
4. [Automation](../AUTOMATION.md) — Assistant contract, validated business commands, interchangeable AI providers.
5. [Brand kit](BRAND-KIT.md) — approved typography, logos, colors, and layouts.
6. [QR design](QR-DESIGN.md) and [QR implementation](QR-IMPLEMENTATION.md) — original payload, correct quiet zone, and local verification.
7. [December 22 Phase One UI audit](UI-AUDIT-2026-12-22.md) — why specific recent pushes need visual review. Not an instruction to revert functional upgrades.

## Master assets
Read the [machine-readable master manifest](../assets/brand/manifest.json) first. Every listed path is relative to the repository root. It identifies the role of each file; no guessing asset names is necessary. Use the original files directly rather than recreating the logo, tracing screenshots, embedding redundant data URLs, or inventing a palette.

- Original SVG wordmarks: `assets/brand/logo-light.svg` on dark surfaces and `assets/brand/logo-dark.svg` on light surfaces. Their transparent PNG derivatives are available for raster-only destinations. Preserve the exact colors and proportions.
- Homepage opening: [Revision 4 SVG motion reference](../assets/brand/homepage-signature-v4.svg), integrated in the homepage and shirt store. The original homepage background/shading must remain untouched; the owner wants the full 2325ms branded opening on all full homepage loads, even when cached. It exits after completion and actual readiness, with reduced-motion and failure escape. The normal hero logo and navigation pine use the exact master artwork inline so neither waits on a separate image. The homepage opening excludes the gold stitches and needle at the owner’s request; use the exact same drawing and timing in the shop on its existing light cream paper with forest-green artwork. The Tools loader remains separate.
- Pine icon: `assets/brand/pine-tree.svg` (navigation logo), and `assets/brand/pine-favicon.png`.
- Colors: `assets/brand/palette.json`. Public site, Orders/Office and QR surfaces have their own established color groups.
- Textures: `assets/brand/backgrounds/`; full-resolution approved brown texture remains at `assets/qr/broch-qr-texture.png`. Legacy textures are labeled and not default choices.
- Fonts: `assets/brand/fonts/`. Schadow and Vintage Signature are exact extracted deployed web fonts, not new font designs or redistributable original source packages. Teko is the approved supporting typeface; the Latin web-font files are vendored with their SIL Open Font License. Respect the owner's font usage rights.
- Admin access: press and hold Office, then select Master Folder. The same manifest drives the folder UI; keep it updated when assets change.

## Design workflow: non-negotiable

- Start from a real Broch screen, not a generic mobile design kit. Use the compact Customers list/profile and existing invoice form as reference for headers, rows, tabs, touch targets, fields and in-app confirmation. The stable visual reference and exact selectors are in [UI-DESIGN.md](UI-DESIGN.md).
- Main headings are visibly Schadow; supporting UI is Teko; Vintage Signature is reserved for its approved expressive treatment. Use actual files from the manifest and existing theme variables, not similar fonts, system defaults, a new logo, or new colors. Branding includes screen composition and interaction—not just forest green.
- Small icon for search, reveal the field on tap; prominent but compact green + for creation; quiet Done/back. Prefer record rows and precisely scoped tabs over excessive nested cards, oversized launchers, decorative badges or duplicate headers. Keep the guide icons icon-only. Keep every action accessible.
- The owner likes a simple appliqué-style inset stitch as an optional decorative brand detail. Reference the Fonts loader in `tools.html` and the single stitched Branding & training callout in `index.html`; use it sparingly, keeping functional controls clean. Always write Rio Grande Valley in full in branded regional copy, never RGV or RGB. See [Brand kit](BRAND-KIT.md).
- No three-dot menus anywhere. Hold the associated heading/tile/record for secondary settings; preserve deliberate confirmation for destructive or consequential operations. Do not replace the existing in-app dialogs with browser alerts.
- Phase One upgrades requested workflows and makes the existing app consistent. Preserve bottom navigation and theme scope; Phase Two will arrange four bottom sections only when the owner directs it. Do not create another isolated application or add a layer of navigation simply because a feature changed.
- Before release, visually compare the implementation at real phone and larger viewport sizes against the named existing Broch reference using fictional records and loaded approved fonts. A test, code diff or successful Vercel build alone does not verify appearance. Add targeted regressions and report limitations. Do not save real customer screenshots in the public repository.

## Development rules
Maintain one ecosystem with replaceable components and ordinary manual workflows that continue functioning when AI is unavailable. Keep large customer files on Synology and structured business records independently of any model. Use actual confirmed customer IDs, never order titles as names. Do not introduce subscriptions, overcomplicated interfaces, or unnecessary login steps.

Before editing, confirm current code and dependent modules and read the full UI contract for any visual or interaction change. Keep existing fonts, approved visual identity, phone-like interactions, and native-feeling dialogs. Test with fictional records, not real charges/messages. Run applicable tests; preserve working data, record limitations, and verify deployment separately from pushing. Do not publish credentials, employee or customer records, private notes, original paid design source packages, or database backups in the Master Folder.

Update the manifest and this guide when new approved brand assets or major developer documents are added. This is a reference library, not a second source of truth for business records.
