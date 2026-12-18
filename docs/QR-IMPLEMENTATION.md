# Shared Broch Custom QR rendering

## Assets and API

`assets/broch-qr.js` provides `BrochQR.render(canvas, input)`, `BrochQR.generate(input)`, `BrochQR.download(input)`, and `BrochQR.clear(canvas)`. Inputs contain the exact `data` string, optional `size` (default 2000 pixels), `displaySize` (default 224 pixels), `variant` (`brand` or `standard`), and `includeLogo`. Downloads also accept `format` (`png` or `svg`) and `filename`.

Use the original texture and wordmark in `assets/qr/`. Assets and the vendored QR encoder/decoder load on demand from this site's own origin. No QR payload goes to another service. PNG output is the validated canvas; SVG embeds the original artwork as data URIs and retains vector QR modules. SVG exports are decoded again before downloading. SVG corner clips use instance-scoped IDs within standalone image documents. Rounded corners only affect the outer quiet-zone corners, never the module grid.

Rendering uses the existing Kazuhiko Arase encoder, with UTF-8 and high error correction for brand variants. The functional mask protects finder separators, timing, alignment, format/version information, and the fixed dark module. A centered logo is omitted if its clear area touches a reserved module. The quiet zone is at least four modules and expands with density.

The final composition is verified with jsQR at the export size, intended small display size, and 320 pixels. Failed candidates progress through a smaller logo, no logo, solid/square treatment, and conventional dark-on-light output. Dense plain fallback can use medium error correction to reduce density. If none decode to the exact payload, the QR stays hidden and the original link remains usable. `data-qr-variant`, `data-qr-verified`, and `data-url` on a rendered canvas report the accepted result. New renders clear old data immediately; asynchronous completion cannot overwrite a newer amount or a cancelled render.

## Migrated surfaces and preserved destinations

| Surface | Destination / behavior |
| --- | --- |
| Homepage QR sheet | `https://brochcustom.com/`, including the original trailing slash |
| Shop QR sheet | `https://brochcustom.com/`, matching the original embedded shop QR |
| Homepage business-card PNG | The same site QR, generated independently and composited into the existing card |
| Homepage legacy payment QR opener | `https://brochcustom.com/pay` |
| Payment sharing panel | Existing `paymentLink()` output; its editable amount formatting remains unchanged |
| PNG / SVG downloads | The exact input used by the sheet, including payment amounts |
| `broch-custom-payment-qr.png` | Regenerated branded asset for the original `https://brochcustom.com/pay` destination |

The original bank/Zelle SVG remains byte-for-byte unchanged inside an Original Zelle code disclosure. A branded Zelle alternative is generated from the exact original `https://enroll.zellepay.com/qr-codes?data=…` payload and decoded before display; failure automatically reveals the original bank code. Cash App links, card SDK, payment calculations, submission contracts, and access controls remain unchanged. There are no QR renderers in the current Orders, Office, invoice, or API sources. The separate `tools-brochcustom` repository was inspected; its current index/model source contains no QR generator or QR sharing surface. Future QR features in these apps should use this shared component and the permanent design rule rather than adding a separate renderer.

## Automated verification

`npm run test:qr` rasterizes the real generator using `@napi-rs/canvas`, the actual texture, and the exact wordmark paths. It decodes PNG and standalone SVG results at 2000, 800, 480, 320, 280, and 224 pixels. Samples include the exact website and checkout URLs, a formatted amount, IDs/tokens/encoded query characters, Unicode, a long URL, and a deliberately plain variant. Tests also cover simultaneous codes, updates racing on the same canvas, cancellation, functional alignment masks (including version 32), missing artwork, and a decoder returning the wrong destination. Tests require development dependencies; production QR rendering remains browser-only.

An independent ZXing-C++ 3.2.2 decoder additionally verified the resulting eight PNG samples at all six sizes. The long sample required the compact plain fallback. A dense token example omitted the logo to preserve a central functional pattern. Real iOS/Android camera and physical-print verification remain a separate release check; automated decoding does not establish compatibility with every camera or payment app.

## Browser release checks

Open the homepage and shop QR sheets, switch language, and download both PNG and SVG. Check that the business-card PNG contains a working site QR. On the payment page, open Payment QR, edit the amount, and confirm that the visible URL and decoded result track the latest amount before downloading. Check small-screen fit without cropping the quiet zone. Do not submit a real payment as part of QR testing.


The December 18 refinement adds a textured brown business card using the original wordmark paths in khaki/gold. `assets/broch-business-card.js` verifies the QR again after compositing it onto the actual card. All QR PNG/SVG outputs have real transparent rounded outer corners. The dense Zelle payload uses a validated compact brand variant without an overlaid logo; this preserves the full payment payload and functional patterns. Physical Zelle-app scanning is still a manual check.


Owner-supplied logo pair (December 18): use `assets/brand/logo-light.svg` exactly as supplied on dark backgrounds and `assets/brand/logo-dark.svg` on light backgrounds. Do not recolor or reconstruct either. The business card uses one continuous texture; `BrochQR.composite` draws only logo-free modules onto that existing background and validates the final composite. Standalone QRs may retain a centered Logo Light.
