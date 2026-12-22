# BC-website

## Architecture and developer instructions

Start with [AGENTS.md](AGENTS.md), [the modular architecture and current module map](docs/ARCHITECTURE.md), and [the optional AI/provider contract](AUTOMATION.md). Broch Custom is one modular repository, with ordinary manual business tools that do not depend on AI credits. Run `npm run test:workspace` for mocked business and integration regressions.

## Branded QR codes

The homepage, shop, payment sharing, business-card export, and static payment QR use the shared `BrochQR` renderer. Read [the permanent design rule](docs/QR-DESIGN.md) and [implementation notes](docs/QR-IMPLEMENTATION.md) before changing QR behavior.

Run `npm install` (including development dependencies), then `npm run test:qr`. QR generation and verification run locally in the browser; payloads are never sent to a QR service. Browser QA should include the payment amount changing while its QR panel is open and both PNG/SVG downloads.
