# Broch Custom brand kit

## Approved fonts

Only these three typefaces are approved:

| Typeface | Role |
| --- | --- |
| Schadow Black Condensed (`Schadow` in CSS) | Display headings and established brand typography |
| Teko | Supporting copy, controls, captions, contact details, URLs, and service labels |
| Vintage Signature | Expressive signature treatment, especially the loading identity; never substitute another script |

The supplied Logo Light and Logo Dark are finished vector artwork. Use their original paths, proportions, and colors; do not retype or recolor them. Use Logo Light on dark surfaces and Logo Dark on light surfaces. Small pine icons can remain icons; they do not replace the approved primary wordmark.

## Color and texture

Use the approved original brown texture (`assets/qr/broch-qr-texture.png`) for the homepage logo panel, dark business card, and branded standalone QR. Brown fallback: `#4C4037`; cream QR marks: `#FFF8F0`; gold accent: `#C7A87A`; supporting khaki: `#E5D8BF`. Preserve the wider website's established cream and green tones where already used.

## Business-card composition

The export is 1400 × 800 with 52px rounded corners. It has one continuous brown background, without a separate QR tile or logo inside the embedded QR.

Use two equal 600px columns with 70px outer margins and a 60px gutter. Their center axes are x=370 and x=1030. Center the original Logo Light, the caption, service list, divider, phone, and email on the left axis. Center the 600px QR and website URL on the right axis. The QR box starts at y=48 so its visible marks align optically with the logo; the URL shares the email baseline at y=700, outside the quiet zone. Preserve the QR quiet zone.

Caption: **MADE IN THE RIO GRANDE VALLEY**, in Schadow Black Condensed with restrained tracking. Use Schadow for the service line as well, taking inspiration from the owner's Facebook banner: **EMBROIDERY · PRINTING · ENGRAVING** framed by two centered gold rules. Each rule is 520px wide, 6px thick, with rounded ends. Keep the contact details and website URL in Teko. Do not add extra slogans, icons, or repeated logos.

Wait for the approved font before export; report an export error instead of silently drawing an unapproved fallback. Decode the final composited QR before downloading. Follow `docs/QR-DESIGN.md` for all QR rendering and validation rules.
