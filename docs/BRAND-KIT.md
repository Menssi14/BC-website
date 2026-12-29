# Broch Custom brand kit

For app interfaces, the [Broch UI design and interaction contract](UI-DESIGN.md) is mandatory. The original app's hierarchy, density, component shapes, and long-press interactions are as important as the colors. Do not apply these logo/font assets to a generic mobile template and call it Broch branding.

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

## Approved homepage opening (Revision 4)

The permanent homepage signature animation is the owner-approved [Revision 4 motion study](../assets/brand/homepage-signature-v4.svg), integrated as inline artwork in `index.html` (`#brand-loader`). The reference SVG is for design review only; its proof background and outlined caption must never replace the live background or live Schadow caption. The original homepage loader's embedded, stationary 1024px JPEG, brown fallback, two radial highlights and vertical shading are retained exactly, including on mobile. Do not add a second texture, wash, video or fade-in.

The separate pine and signature follow the supplied exact paths/clip silhouettes; the pine traces continuously left to right, while the pen follows the sequential letter strokes and lifts. Start the pine and name together on one shared timeline (2325ms); finish them together. The owner removed the animated gold seam and needle from the homepage opening to reduce simultaneous animation; do not reintroduce them from the motion study. Keep the caption **RIO GRANDE VALLEY** in live Schadow. Preserve the original background from first paint until the overlay exits.

Owner correction: the full signature opening must be visible on every actual homepage load, even cached visits and reloads. The old first-session/cached bypass is retired. Play both drawing tracks for their approved 2325ms duration, briefly retain the finished signature, then fade out in 160ms when the page is ready. A real failure has a six-second escape; reduced motion shows the completed static mark only while waiting for readiness, and a back/forward-cache restoration does not replay. The normal hero wordmark and navigation pine are the exact original master vectors embedded inline in the homepage; keep their original path geometry, fill and proportions, and keep the approved brown hero texture. No asynchronous logo image or fallback text may appear in the normal page. The shirt store uses the same owner-approved signature and pine drawing, with exactly the same timeline and caption, in light mode on the shop’s original cream paper with dark forest-green artwork. No separate logo panel, seam, needle, or extra visible opening status. The full opening waits for both its draw and the shop to be ready; retain the 8.5-second escape, reduced motion, and no back/forward-cache replay. The local 3D preview uses a quiet green spinner with actual byte progress and initializes only after the opening exits. Tools Fonts retains its separate stitched treatment.

## Signature appliqué stitch

The owner approves a simple, restrained stitch as an optional Broch Custom decoration. Use it selectively where a framed section should feel sewn onto the underlying material, not as an obligatory border on every component. The reference is the inset dashed seam around the Fonts loader in `tools.html` and the combined Branding & training panel in `index.html`. Reuse a thin (1px) dashed line, about 9px inside the frame, in an existing muted brand color; follow the frame's corners. Keep it static, subtle and non-interactive. Preserve the original texture, normal functional borders and typography. Do not use solid top or side accent bars as decoration (including featured service panels and service dialogs). Use plain thin frames or the optional stitch instead; preserve functional status indicators and separators. Avoid extra ornament and decorative stitching on routine controls or dense operational lists.

Keep Branding & Training together in one compact, secondary homepage panel. The owner approved the wording in `index.html` on December 28, 2026: lead with building a consistent identity across uniforms, merchandise, storefronts, websites and social media, combining design expertise with hands-on production experience; then mention practical training for people starting or growing their shops. It supports the three main trades and should not compete as two full service cards.

Public copy should put customer needs and products first; explain techniques such as DTF and UV printing in the detailed service descriptions. Name the three trades (printing, embroidery and laser engraving) in the hero. Include cups, mugs, tumblers, bottles, and compatible curved/cylindrical surfaces in UV printing. Keep the existing quote form open to custom orders, branding and classes; say “Send request” and “Request sent” only on confirmed success. Keep English and Spanish homepage copy aligned, and use “cart” rather than “bag” in the shop. Do not imply a new shipping, payment, warranty or pricing policy without the owner's confirmation. The existing embroidery setup fee is a digitization charge, not a branding fee.

## Regional naming

Always spell out **Rio Grande Valley** in Broch Custom public copy, captions, headings, receipts, exports, share text and other branded communications. Do not abbreviate the regional name as RGV or RGB; uppercase presentation such as RIO GRANDE VALLEY is fine where the established design uses it. Spanish copy may use Valle del Río Grande. Use the region rather than the city as the public-facing brand location, including the homepage footer, page and share titles, store/Tools contact labels, invoices and branded email footers. Do not add a redundant city/location eyebrow above the hero headline. Retain the actual city only where operationally needed (postal addresses, shipping, tax, maps, specific pickup instructions and structured business-location data). This rule is for the region, not technical RGB color terminology or official identifiers and proper names.

## Business-card composition

The export is 1400 × 800 with 52px rounded corners. It has one continuous brown background, without a separate QR tile or logo inside the embedded QR.

Use two equal 600px columns with 70px outer margins and a 60px gutter. Their center axes are x=370 and x=1030. Center the original Logo Light, the caption, service list, divider, phone, and email on the left axis. Keep the approved right column unchanged: 600px QR at x=730, y=48, and website URL centered at x=1030 with baseline y=700, outside the quiet zone. The left composition is vertically centered after tightening the contact block: apply a 16px downward offset to that column, with phone/email local baselines y=602/656. Preserve the QR quiet zone.

Caption: **MADE IN THE RIO GRANDE VALLEY**, in Schadow Black Condensed with restrained tracking. Use Schadow for the service line as well, taking inspiration from the owner's Facebook banner: **EMBROIDERY · PRINTING · ENGRAVING** in cream-white `#FFF8F0`, matching the logo and QR marks, framed by two centered gold rules. Each rule is 520px wide, 6px thick, with rounded ends. Keep the contact details and website URL in Teko. Do not add extra slogans, icons, or repeated logos.

Wait for the approved font before export; report an export error instead of silently drawing an unapproved fallback. Decode the final composited QR before downloading. Follow `docs/QR-DESIGN.md` for all QR rendering and validation rules.

## Ecosystem consistency

See `docs/BRAND-AUDIT-2026-12-18.md` for reviewed pages and the remaining component refinements. Embedded documents must load the approved UI fonts themselves; parent font declarations do not carry into an iframe. Brand-font restrictions apply to the interface, not the customer's design/font samples. Preserve meaningful product, warning, success, and garment colors.
