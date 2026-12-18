# Broch Custom project instructions

Preserve Broch Custom's established branding: Schadow display lettering, Teko supporting text, and the existing cream, green, and brown palette. Keep English and Spanish service content consistent.

## Permanent QR design rule

Read [docs/QR-DESIGN.md](docs/QR-DESIGN.md) before changing any QR surface. Use the shared `BrochQR` implementation in `assets/broch-qr.js` for new QR codes and exports. The exact original brown texture and cream/gold wordmark are in `assets/qr/`.

Generate every code from its exact original payload, retaining URL parameters, amounts, identifiers, and tokens. Preserve functional modules and a quiet zone of at least four modules. Never use the approved Cash App reference pattern for another destination. Never send private QR data to an external generator.

Validate the final composited output against the exact payload. If the branded code fails, reduce decoration or use the verified plain fallback. Failed codes must stay hidden, with the original link available. Keep original third-party-controlled payment codes intact as a fallback. The owner permits a verified branded Zelle alternative using its exact original payload. QR exports and business cards must have rounded outer corners; the business card uses the full brown texture and khaki/gold lettering.

Run `npm run test:qr` for QR changes. Test the actual UI and downloads as well as the generator; record real-device and physical-print checks separately from automated decoding.
