# Broch Custom project instructions

You are maintaining the existing Broch Custom business app, not designing a new generic mobile app. Preserve its compact, distinctive phone-first interface, established Schadow display lettering, Teko supporting text, and existing cream, forest-green, brown and restrained gold palette. Keep English and Spanish service content consistent.

**Mandatory for every UI edit:** read [the Broch UI design and interaction contract](docs/UI-DESIGN.md) before writing code. Name and reuse the nearest existing Broch component/visual reference. A green generic card layout is not branding; match hierarchy, typography, row density, controls, navigation and gestures. Do not redesign unrelated views or import a new template. Preserve the bottom navigation during Phase One; Phase Two's four-section arrangement requires the owner's specific direction. Test the rendered changed screen at phone and wider sizes with fictional data, compare with the named reference, and report visual verification separately from automated tests or deployment. If visual inspection is unavailable, disclose that limitation rather than calling the appearance verified.

## Master reference folder

For every design or development task, start with [the AI master guide](docs/AI-GUIDE.md) and [the approved asset manifest](assets/brand/manifest.json). Reuse existing source files, colors, textures and approved fonts rather than recreating them. The Office Admin Master Folder is driven by that manifest; maintain it as assets and guides change. Keep only brand/reference assets and nonsecret documentation here, never customer data or credentials.

## Permanent brand details

Use a simple, optional appliqué-style inset stitch selectively on suitable framed presentation surfaces; reuse the approved Fonts loader and combined homepage Branding & training callout. Do not stitch every control or use decorative solid top or side accent bars. The main homepage opening is only the signature, pine, and regional caption: no stitched progress line or needle there. The shirt store uses the same full homepage signature opening in light mode: its original cream paper, dark forest-green artwork and regional caption, without stitching. Tools Fonts keeps its separate loader. Always use **Rio Grande Valley** as the branded location (never RGV, RGB or a city-only brand label); keep accurate city data for postal addresses, taxes, shipping, maps and specific pickup instructions. Preserve technical color terms, proper names and Spanish translations. See [the brand kit](docs/BRAND-KIT.md).

## Permanent interface interaction rule

Orders is the owner's approved baseline. Do not change its layout, controls, or workflow unless the owner specifically requests that Orders change. Do not add a search control. Trash opens by holding the Orders bottom tab; a short tap opens the board. Keep the separate Trash button removed. This is a specific navigation refinement, not permission for a broader Orders redesign.

Do not add three-dot, ellipsis, or overflow buttons for extra settings anywhere in Broch Custom. Keep primary actions visible and place secondary settings behind a press-and-hold on the associated existing heading, tile, or record (normally 650 ms). Preserve access to every existing option. A short tap must keep its ordinary action or do nothing; cancel a hold when the pointer moves, leaves, or is released early. Keep keyboard and assistive-technology activation available without adding visual clutter. Customers options are opened by holding the Customers heading.

## Permanent modular architecture rule

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing Orders, Office, Assistant, shared records or provider integrations. Broch Custom must remain **interconnected but independently replaceable**: one repository, simple UI, ordinary JS modules and shared interfaces, and near-zero recurring infrastructure costs wherever practical. Prioritize reliability and day-to-day usability over overengineering. Keep heavy files on Synology and use structured records for business data; preserve confirmed customer IDs and independent unassigned records. No unnecessary new services, passwords or paid dependencies.

Quick AI orders are capture-first: use the facts already supplied, do not force a customer or a missing size/deadline/price. If structured details are incomplete, save a NOTE/READ order with all known information after the existing single Save review. Do not charge another model request merely to confirm a finished order. Preserve the ability to enter multiple prompts and save directly without AI.

AI is optional and provider-agnostic. Gemini is the current provider; future OpenAI or a locally hosted LLM must plug into `lib/ai/providers/` and the stable Broch command contract, not replace the business system. Manual tools must work when AI is disabled, out of credits or offline. No silent paid provider fallback. Keep privileged keys and customer data protected at the server boundary without unnecessary employee friction. Never allow a model to invent identity, charge a card, send messages or delete records outside validated, reviewed operations.

The owner authorizes routine implementation and GitHub pushes for requested tasks; do not repeatedly ask for permission to make the requested change. This does not authorize exposing credentials, altering unrelated business records or redesigning unrequested workflows. Preserve the current approved behavior when unsure, and explain genuinely blocking choices.

Keep changes small, modular, reversible and backward-compatible. Run the applicable tests (including `npm run test:workspace`); report what was actually tested, what remains coupled and what was actually deployed. Preserve existing UI and data unless the owner requests a change. See [AUTOMATION.md](AUTOMATION.md) for the provider and action contract.

## Permanent QR design rule

Read [docs/QR-DESIGN.md](docs/QR-DESIGN.md) before changing any QR surface. Use the shared `BrochQR` implementation in `assets/broch-qr.js` for new QR codes and exports. The exact original brown texture and cream/gold wordmark are in `assets/qr/`.

Generate every code from its exact original payload, retaining URL parameters, amounts, identifiers, and tokens. Preserve functional modules and a quiet zone of at least four modules. Never use the approved Cash App reference pattern for another destination. Never send private QR data to an external generator.

Validate the final composited output against the exact payload. If the branded code fails, reduce decoration or use the verified plain fallback. Failed codes must stay hidden, with the original link available. Keep original third-party-controlled payment codes intact as a fallback. The owner permits a verified branded Zelle alternative using its exact original payload. QR exports and business cards must have rounded outer corners; the business card uses the full brown texture and khaki/gold lettering.

Run `npm run test:qr` for QR changes. Test the actual UI and downloads as well as the generator; record real-device and physical-print checks separately from automated decoding.


Owner-supplied logo pair (December 18): use `assets/brand/logo-light.svg` exactly as supplied on dark backgrounds and `assets/brand/logo-dark.svg` on light backgrounds. Do not recolor or reconstruct either. The business card uses one continuous texture; `BrochQR.composite` draws only logo-free modules onto that existing background and validates the final composite. Standalone QRs may retain a centered Logo Light.


Read `docs/BRAND-KIT.md` before visual changes. Only Schadow, Teko, and Vintage Signature are approved. Use Schadow for the business-card regional caption and banner-inspired service line; keep contact details in Teko. Center the two columns on the documented axes. Preserve the approved logo vectors and continuous texture.

## Permanent order edit log retention rule

The order edit log belongs to the order. Keep it embedded in the order record, including while in recoverable Trash; permanently delete the log when the order is permanently deleted or expires. Never copy that edit log into a separate archive, local draft, manual backup export, or customer history. Keep the normal Orders UI unchanged; expose read-only history in Orders → Trash → Order History → Edit log and the assistant on explicit request. Never reconstruct missing historical edits or claim individual employee attribution without actual identity.
