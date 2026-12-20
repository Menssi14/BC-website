# Tools consolidated into BC-website

The main Vercel project now serves all current features. There is no runtime dependency on the tools-brochcustom repository or deployment.

| Feature | Main-site location | Source |
| --- | --- | --- |
| Public tools | `/tools` | `tools.html` |
| Focused font link | `/fonts` or `/tools?tool=fonts#fonts` | `tools.html` |
| Focused large-file sharing | `/file-share` or `/tools?tool=files#files` | `tools.html` |
| Staff design library | Store: hold the wordmark (keyboard: focus it, Shift+F10), enter existing admin password | `assets/store-design-library.html`, `assets/store-catalog.js`, `assets/store-library.js`, `assets/store-library.css` |
| Published shirts | `/store` | `store.html` |
| Product viewer component | Embedded only, loaded on demand | `assets/store-viewer.html` |
| Standalone Mockup | Removed from public navigation and standalone routes | Desktop HTML delivered separately |

Pages remain separate files in one repository so their code downloads only when needed. The storefront's existing shirt renderer and dormant attached-product viewer are retained; public Fonts does not download either renderer or any garment models. The file-share DST preview remains intact.

## Existing storage, no bulk migration

The Supabase project and `files` bucket remain unchanged. `_catalog/catalog.json` still stores library metadata; NAS artwork remains under `_designs/`. Store collections retain `_store/collection-<id>.json`, with the original UTRGV read fallback. Fonts use NAS `_fonts/`, shared files use `_share/`, and font settings stay in Supabase `_settings/`. Order photo-upload tokens still use the same schema and `_share/kiosk_...` storage.

The main `/api/minio-file` already supports all active Tools calls. It remains the only deployed implementation; the older duplicate Tools handlers are superseded, not installed beside it. Large files still upload directly to signed NAS URLs, avoiding the serverless body-size limit. No storage files, customer records, orders, listings or designs are deleted by this code migration.

## One catalog is the product source

`_catalog/catalog.json` version 2 is now the only editable source for Store collections and products. Its folders are collections; designs are automatically sellable products. There is no separate publication step. Each collection has a `storeVisible` switch. Hiding retains its designs and metadata while excluding it from public Store views; staff can still see and edit it. Nested hidden folders exclude their designs. Empty collections stay in Admin but do not create empty public tabs.

The one-time upgrade matches existing collection names/IDs to catalog folders, preserves shop colors/accent/icons and product thumbnails, imports any Store-only artwork references, and avoids duplicate product records. Public reads can derive this without writing. The first staff Catalog open saves the unified document. Later version-2 loads never re-import the old lists, so deleted products stay deleted. The old `_store/collections.json` and `_store/collection-<id>.json` records remain untouched as inactive migration backups, not a second management system.

New collection defaults: visible, white/black/navy shirts, Broch green accent. Existing price/size configuration remains shop-wide. `storeColors`, `storeAccent`, `storeIcon`, `storeKicker` and `storeVisible` live on catalog folder records; `storeThumb` is an optional design cache. New image uploads generate a small thumbnail. Store browsing does not write thumbnails or products to cloud storage.

Every edit reads current records and merges changed fields against the editor's saved baseline. Independent changes are retained; conflicting edits/deletes are rejected with an in-app message. Failed reads, malformed documents, invalid folder hierarchies and failed writes must never become an empty successful save. Autosave has visible progress and retry. Object storage is still not a transactional database; simultaneous read/write races across independent devices cannot be made atomic by this client merge.

## Admin scope

The owner chose the existing Store Admin unlock. The library loads only after that unlock, its frame validates same-origin parent messages, and the storefront filters hidden collections out of public views. This is interface access control, not new server-enforced private storage. Existing Supabase/NAS access policy is unchanged. Do not describe it as a new security boundary.

## Retiring the old repository and domain

All active Tools source is now in this repository. The full former Mockup source is preserved in `assets/store-viewer.html`; the separately delivered desktop HTML bundles all four GLBs and supporting font and can run without the NAS. Old source snapshot: tools-brochcustom commit `065cf6f20b29cd709f0d72887b968946cb7878e7`.

The `tools.brochcustom.com` custom domain was moved in Vercel from the old `tools` project to `bc-website` and showed Valid Configuration in the main project. Its root redirects to the canonical main `/tools` route, preserving query parameters (including `orderUpload`) and browser fragments. A redirect is used because a root rewrite can lose to the existing static homepage. The old repository/project is no longer needed to serve this domain. Repository deletion is left to the owner; no repository or Vercel project was deleted during migration.

## Validation

Parse main-page, Store, Tools, embedded DST, staff-library, viewer and desktop scripts. Run `node tests/store-library.cjs`. Verify the order-photo uploader script is unchanged. Check public Fonts/File Share and focused links on the deployed main origin. Review the staff library and Catalog visibility and appearance controls without creating test products in live storage. Desktop GLB headers, embedded resources and scripts are validated; physical-device WebGL/offline checks are separate.
