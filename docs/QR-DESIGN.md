# Broch Custom — Permanent QR Design Rule
**Developer handoff | Approved December 17, 2026**

## 1. Prompt to the next AI (copy verbatim)

You are continuing development of the existing Broch Custom website and its applications. The owner approved a branded QR code for a physical Square payment reader; the printed version scans correctly with Cash App. Use this document and its accompanying assets as the authoritative QR design standard for Broch Custom.

**Implement this as a permanent project rule, not a one-time graphic.** First inspect the current repository and locate all QR generation, rendering, download, printing, and sharing paths, including payments, invoices, orders, customer-facing links, tools, and admin applications. Reuse the existing architecture and dependencies where appropriate. Add this rule to the repository's existing AI/developer instructions or brand/design-system documentation. Create one shared QR generator or component so new codes automatically follow the approved style, and migrate existing generic QR surfaces to it without changing their destinations, functionality, or access controls. Keep any third-party-controlled QR that cannot safely be customized intact.

Use the exact original Broch Custom wordmark and brown textured background supplied in the assets. The final approved QR shows only the original BROCH Custom lettering inside the central code area, not beneath it, and contains no pine trees, crest, outside label, or third-party payment icon. Preserve the design's proportions, cream dots, rounded finder patterns, gold script, dark textured square background, and generous clear margin. Do not substitute a different font, recreate the lettering, or use an AI-generated QR image.

Generate a genuine QR code for **each exact destination**. Never reuse or recolor the approved Cash App pattern to represent a different URL. Never assume that a QR works just because it looks right. Apply a scan-safe design, protect all required QR functional modules, and verify the resulting QR against the exact input payload. If necessary, reduce or remove the logo, increase module fill/contrast, simplify functional shapes, or switch to the standard dark-on-light fallback. Scan reliability outranks visual styling. Do not silently deploy a QR that fails validation.

After implementation, test existing flows and representative QR payload lengths (including long URLs), ensure dynamic amounts/order IDs/tokens remain unchanged, confirm multiple QR codes can coexist on the same page, and check high-DPI rendering/export and small mobile sizes. Report changed files, verified tests, unresolved issues, and any codes that required a fallback. Ask the owner before making unrelated website changes.

## 2. Approved look and assets

- The design is a **1:1 square**. The approved master has a 1000 × 1000 SVG viewBox; a raster export was 2000 × 2000 px. The physical SVG was sized 12 × 12 in for initial editing, but the web component must be responsive; no fixed physical size is required.
- Modules/lettering cream: **#FFF8F0**.
- Custom script accent: **#C7A87A**.
- Solid brown fallback: **#4C4037** (chosen to approximate the exact original textured brown).
- Background: original textured brown artwork extracted directly from the owner's xTool SVG; fill the entire square, including quiet zone. Do not use a bright or noisy texture that reduces local contrast.
- Original wordmark: exact vector paths for BROCH and Custom, no pine trees or surrounding crest. Maintain its intrinsic aspect ratio of approximately 2.28:1.
- Finder markers: rounded outer ring and rounded central square at top-left, top-right and bottom-left.
- Data modules: round cream dots centered on their module grid, not random decorative dots.
- No Cash App dollar logo, no surrounding heading, and no extra text below the QR in the graphic. If a surface needs a readable destination, label it separately in normal UI.

### Included assets (in the handoff ZIP)

| File | Use |
| --- | --- |
| assets/broch-qr-texture.png | Exact original brown background; extracted at 2000 × 1999 px |
| assets/broch-qr-wordmark.svg | Transparent, vector-only exact BROCH Custom wordmark |
| assets/approved-reference.svg | Approved working Cash App design; visual reference only for different URLs |
| assets/approved-reference-preview.png | 800 × 800 preview for easy visual comparison |

Original artwork is stored in this repository under `assets/qr/`.

## 3. Exactly how the approved Cash App design was built

1. Retrieved the user's actual Cash App-generated SVG from:
   https://cash.app/qr/$BrochCustom?size=288&margin=0&bg=000000&logoColor=ffffff&format=svg
2. Kept its original 37 × 37 module geometry, rounded dot layout, finder positions and existing center knockout; removed the solid black background and the Cash App icon group. The original encoded destination was confirmed by decoding, including its query parameter: `https://cash.app/$BrochCustom?qr=1`.
3. Converted the original foreground white to #FFF8F0. Preserved black/white mask semantics (mask colors are not visible brand fills). Converted rgba fills to compatible SVG fills and removed recursive mask references for export compatibility.
4. Extracted the original 2000 × 1999 textured PNG embedded in the owner's ELVIN JONES.svg and stretched it only imperceptibly to a perfectly square canvas.
5. Isolated the exact original vector outlines of the BROCH lettering and gold Custom script. No new typography was used.
6. Placed the Cash App QR at x=100, y=100, width=800, height=800 on the 1000-unit square. This results in a quiet zone of 4.625 module widths on a 37-module QR.
7. Placed the wordmark inside the empty center: x=384, y≈449, width=232, height≈102. (23.2% of total canvas width; 29% of active QR width.) It is visually centered on both axes.
8. Exported SVG and a 2000 × 2000 PNG and verified the code by decoding a grayscale polarity-inverted rendering. It decoded to the exact same URL at 2000, 800, 480, and 320 pixels. The normal-polarity-only decoder did not recognize it until inverted; the owner subsequently confirmed the physical print works on Cash App. This is a real-world test of this specific code, not proof all future inverted codes work on all scanners.

### Measured geometry from the approved SVG

- Original source grid: 288 units / 37 modules ≈ 7.7838 units/module.
- Dot diameter: 0.75 module; radius approximately 0.375 module. Use larger dots or square modules as needed for scan reliability.
- Finder: 7 × 7 modules; outer corner radius ≈ 1.96 modules. Hollow center is 5 × 5 modules with corner radius ≈ 0.98 module, and inner square is 3 × 3 modules with radius ≈ 0.235 module. Preserve the 1-module frame and separator.
- The original Cash App knockout was a central square of 13 × 13 modules (35.1% of that source grid). Do **not** automatically use this large knockout on other payloads! It was part of Cash App's own original design and was individually tested.
- The approved wordmark occupies much less than that empty area. A smaller logo/knockout may be necessary for newly generated QR versions or denser URLs.

## 4. Implementation guidance for a reusable generator

### Interface (conceptual, adapt to project)
```ts
type BrochQRInput = {
  data: string;        // exact unmodified destination or payload
  size?: number;      // rendered square dimension
  variant?: "brand" | "standard";
  includeLogo?: boolean;
};
```
This is a conceptual API, not a claim that an existing repository uses these names.

1. Use a reputable real QR encoder and derive the module matrix from the input data. Prefer high error correction for logo-bearing codes, subject to data density and successful decoding. Do not draw from the reference image, and do not alter the URL to make it shorter unless the owner authorizes an equivalent redirect.
2. Get the actual grid size N from the encoder (QR versions vary). Compute the quiet zone as at least four modules on every side; target proportions of 10% padding per edge when feasible, otherwise keep at least four modules. Draw the QR and the background square using consistent coordinates; avoid cropping or nonuniform scaling.
3. Preserve finder patterns and separators, timing, alignment, format/version information and other reserved functional modules. Only decorate within allowed shapes and preserve the module geometry. The exact rounded style of the reference is a target, not justification to remove required patterns.
4. Render the dark textured square and cream round data dots. Use the supplied wordmark paths or load the SVG as a trusted local image. Logo placement must be computed for the actual QR version, with conservative occlusion and padding; do not blindly clear a central rectangle. If a central alignment or functional pattern would be obstructed, shrink, reposition only if visually acceptable and validated, or omit the logo. Start with a small centered logo and validate, not with the original Cash App's large knockout.
5. Render the logo on a clear dark background while keeping safe module geometry. Use original gold script, cream lettering, and intrinsic proportions. Never recolor script to Cash App green. For the dark-on-light fallback, use a contrast-safe dark mark or omit it.
6. Export the same actual render to PNG/SVG when needed; avoid remote asset dependencies in downloaded/printed outputs, and ensure SVG resource IDs are unique for each instance or scoped to individual image documents. Keep accessible labels separate from the code. Never send private order or payment data to a third-party generator without authorization.
7. For reliability, validate the final composited image (not merely the underlying matrix) with a decoder capable of both polarities. Decode again at representative display/print sizes. Compare the returned data exactly with the requested data. If decoding fails, attempt a safer brand variant (smaller logo, less occlusion, larger or square dots, solid background), then a conventional dark-on-light QR with four-module quiet zone, no logo if needed. If still invalid, show an error and do not present it as a usable code.

## 5. Required acceptance checklist

- [ ] Central Broch Custom wordmark only; no Cash App icon or full crest.
- [ ] Exact visual palette and approved texture (solid fallback only when needed).
- [ ] Square, centered, aligned, clean finder patterns and quiet margins.
- [ ] Genuine dynamic QR generated independently for each original payload.
- [ ] Existing payment/order/invoice/service links remain exact, including query parameters, IDs and tokens.
- [ ] Actual final image decodes to the input payload; automated tests cover branded and fallback variants, multiple sizes and long payloads.
- [ ] Test directly with iOS and Android cameras and relevant applications (e.g., Cash App for its own payment code) on real screens and sample printouts where applicable. Automated polarity inversion is not a replacement for device testing.
- [ ] QR codes remain readable at the intended display or print size, with no CSS scaling distortion, cropping, or overlap.
- [ ] Shared generator/design tokens are documented and reused; add the rule to the repository instructions so future AI edits follow it.
- [ ] Report the files changed, tests run, any exceptions or fallback behavior, and any real-device tests still pending.

**Standing priority:** When a visual choice conflicts with reliable scanning or preserving the exact destination, choose reliability. This document defines the appearance and validation standard; it does not itself modify the website.


## Owner refinement — December 18, 2026

Round the outer corners of QR artwork in both the on-screen view and downloaded PNG/SVG. Keep the entire quiet zone and all functional modules intact. Use the original brown texture across the whole business card, the exact wordmark outlines in khaki/gold, and light khaki contact information. Preserve rounded card corners. Zelle may also receive a branded QR generated from its exact original encoded destination; keep the original bank-provided code available as a fallback and validate the branded output before displaying it.


### Consolidated artwork refinement
Use the owner's latest Logo Light on dark surfaces and Logo Dark on light surfaces, with their original colors and paths. On the business card, keep the logo outside the QR only. Embed the QR modules directly over the card's single continuous texture without a separate square panel, knockout plate, or second logo. Validate the actual resulting composite.
