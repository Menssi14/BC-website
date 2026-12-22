# Broch Custom — AI master reference

Start here for any development or brand-design work. The owner wants an intuitive, modular, low-cost business ecosystem. The latest GitHub main branch is the source of truth. Do not rely on a past conversation, an old download, or an unofficial brand recreation.

## Read in this order
1. [AGENTS.md](../AGENTS.md) — permanent owner instructions.
2. [Architecture](ARCHITECTURE.md) — module responsibilities, current implementation status, and future boundaries.
3. [Automation](../AUTOMATION.md) — Assistant contract, validated business commands, interchangeable AI providers.
4. [Brand kit](BRAND-KIT.md) — approved typography, logos, colors, and layouts.
5. [QR design](QR-DESIGN.md) and [QR implementation](QR-IMPLEMENTATION.md) — original payload, correct quiet zone, and local verification.

## Master assets
Read the [machine-readable master manifest](../assets/brand/manifest.json) first. Every listed path is relative to the repository root. It identifies the role of each file; no guessing asset names is necessary. Use the original files directly rather than recreating the logo, tracing screenshots, embedding redundant data URLs, or inventing a palette.

- Original SVG wordmarks: `assets/brand/logo-light.svg` on dark surfaces and `assets/brand/logo-dark.svg` on light surfaces. Their transparent PNG derivatives are available for raster-only destinations. Preserve the exact colors and proportions.
- Pine icon: `assets/brand/pine-tree.svg` (navigation logo), and `assets/brand/pine-favicon.png`.
- Colors: `assets/brand/palette.json`. Public site, Orders/Office and QR surfaces have their own established color groups.
- Textures: `assets/brand/backgrounds/`; full-resolution approved brown texture remains at `assets/qr/broch-qr-texture.png`. Legacy textures are labeled and not default choices.
- Fonts: `assets/brand/fonts/`. Schadow and Vintage Signature are exact extracted deployed web fonts, not new font designs or redistributable original source packages. Teko is the approved supporting typeface; the Latin web-font files are vendored with their SIL Open Font License. Respect the owner's font usage rights.
- Admin access: press and hold Office, then select Master Folder. The same manifest drives the folder UI; keep it updated when assets change.

## Development rules
Maintain one ecosystem with replaceable components and ordinary manual workflows that continue functioning when AI is unavailable. Keep large customer files on Synology and structured business records independently of any model. Use actual confirmed customer IDs, never order titles as names. Do not introduce subscriptions, overcomplicated interfaces, or unnecessary login steps.

Before editing, confirm current code and dependent modules. Keep existing fonts, approved visual identity, phone-like interactions, and native-feeling dialogs. Test with fictional records, not real charges/messages. Run applicable tests; preserve working data, record limitations, and verify deployment separately from pushing. Do not publish credentials, employee or customer records, private notes, original paid design source packages, or database backups in the Master Folder.

Update the manifest and this guide when new approved brand assets or major developer documents are added. This is a reference library, not a second source of truth for business records.
