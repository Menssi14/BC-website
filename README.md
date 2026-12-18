# BC-website

## Branded QR codes

The homepage, shop, payment sharing, business-card export, and static payment QR use the shared `BrochQR` renderer. Read [the permanent design rule](docs/QR-DESIGN.md) and [implementation notes](docs/QR-IMPLEMENTATION.md) before changing QR behavior.

Run `npm install` (including development dependencies), then `npm run test:qr`. QR generation and verification run locally in the browser; payloads are never sent to a QR service. Browser QA should include the payment amount changing while its QR panel is open and both PNG/SVG downloads.
