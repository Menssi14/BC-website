# Tools consolidated into BC-website

The main Vercel project now serves all current features. There is no runtime dependency on the tools-brochcustom repository or deployment.

| Feature | Main-site location | Source |
| --- | --- | --- |
| Public tools | `/tools` | `tools.html` |
| Focused font link | `/fonts` or `/tools?tool=fonts#fonts` | `tools.html` |
| Focused large-file sharing | `/file-share` or `/tools?tool=files#files` | `tools.html` |
| Staff design library | Store: hold the wordmark, enter existing admin password | `assets/store-design-library.html`, `assets/store-library.js`, `assets/store-library.css` |
| Published shirts | `/store` | `store.html` |
| Product viewer component | Embedded only, loaded on demand | `assets/store-viewer.html` |
| Standalone Mockup | Removed from public navigation and standalone routes | Desktop HTML delivered separately |

Pages remain separate files in one repository so their code downloads only when needed. The storefront's existing shirt renderer and dormant attached-product viewer are retained; public Fonts does not download either renderer or any garment models. The file-share DST preview remains intact.

## Existing storage, no bulk migration

The Supabase project and `files` bucket remain unchanged. `_catalog/catalog.json` still stores library metadata; NAS artwork remains under `_designs/`. Store collections retain `_store/collection-<id>.json`, with the original UTRGV read fallback. Fonts use NAS `_fonts/`, shared files use `_share/`, and font settings stay in Supabase `_settings/`. Order photo-upload tokens still use the same schema and `_share/kiosk_...` storage.

The main `/api/minio-file` already supports all active Tools calls. It remains the only deployed implementation; the older duplicate Tools handlers are superseded, not installed beside it. Large files still upload directly to signed NAS URLs, avoiding the serverless body-size limit. No storage files, customer records, orders, listings or designs are deleted by this code migration.

Staff can save a design without publishing it, then choose **Add to store**, review the name, collection and existing shop-wide shirt pricing/sizes/colors, and explicitly publish. Publishing reads the current saved collection first, keeps other listings and rejects duplicates. Read/save/thumbnail failures stay visible; the UI only updates after acknowledged storage success. Storage remains last-write-wins; simultaneous independent staff edits are not a transactional database.

## Admin scope

The owner chose the existing Store Admin unlock. The library loads only after that unlock, its frame validates same-origin parent messages, and public storefront visits do not fetch unpublished catalog metadata. This is interface access control, not new server-enforced private storage. Existing Supabase/NAS access policy is unchanged. Do not describe it as a new security boundary.

## Retiring the old repository and domain

All active Tools source is now in this repository. The full former Mockup source is preserved in `assets/store-viewer.html`; the separately delivered desktop HTML bundles all four GLBs and supporting font and can run without the NAS. Old source snapshot: tools-brochcustom commit `065cf6f20b29cd709f0d72887b968946cb7878e7`.

The old Tools deployment can redirect to the main `/tools` route. To retain previously shared `tools.brochcustom.com` URLs independently of its old deployment/repository, move that custom domain in Vercel to the BC-website project. This repository already contains a host-specific root rewrite preserving query parameters (including `orderUpload`) and browser fragments. DNS/custom-domain reassignment is separate from a Git commit; do not claim it happened unless verified in Vercel. Do not delete the old Vercel project until the domain is transferred if old links must remain usable.

## Validation

Parse main-page, Store, Tools, embedded DST, staff-library, viewer and desktop scripts. Run `node tests/store-library.cjs`. Verify the order-photo uploader script is unchanged. Check public Fonts/File Share and focused links on the deployed main origin. Review the staff library and publication dialog without creating test products in live storage. Desktop GLB headers, embedded resources and scripts are validated; physical-device WebGL/offline checks are separate.
