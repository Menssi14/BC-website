# Broch Custom branding audit

December 18, 2026 · Main website, Shop, Tools, Orders, Office, and payment pages

## Overall finding

The identity is recognizable across the ecosystem: condensed display lettering, Teko supporting text, warm cream, forest green, brown, and restrained gold. The approved brown business card and homepage wordmark panel fit this identity. The main opportunity is consistency in the smaller components, rather than a new color scheme.

## Corrections and status

| Surface | Finding | Correction and status |
| --- | --- | --- |
| Tools catalog | Category and detail headings used Oswald instead of the approved display face. The embedded catalog had no Schadow font declaration. | Use Schadow for headings, Teko for controls, and embed the same supplied Schadow font inside the catalog document. Published. |
| 3D model tool | Hint and loading text referenced Roboto Slab. | Use the existing approved Schadow/Teko stack. Published. |
| Office Admin | Each menu label included an arrow while CSS added another. Employee-card column styling also stacked the navigation labels and arrows. | Draft prepared: one arrow per row, horizontal alignment, and the existing rounded Office list treatment. Employee detail cards retain their own layout. Office was not published in this audit. |

Changes are cosmetic. No customer records, orders, invoices, inventory counts, payment calculations, notification settings, or model/artwork data were intentionally edited.

## Coverage

| Page or area | Review | Result |
| --- | --- | --- |
| Homepage | Live header, hero, service cards, footer, quote form; source for service dialogs, contact/share surfaces, loading identity, and responsive rules | Strong match. Keep the approved logo and continuous brown texture. |
| Shop | Live loading screen, collection display, contact panel; source for cart/checkout and responsive styling | Palette and fonts fit. Collection/team colors belong to the products and should remain distinct. |
| Tools | Live catalog categories/details, Font, File, and Model tabs; source for embedded catalog, file utilities, sharing, and responsive rules | Font drift corrected. Font-library artwork samples remain unrestricted customer design choices. |
| Standalone model page | Live embedded model interface; complete page source | Existing cream/green controls fit. Two UI font references corrected. |
| Orders | Live new-order form; source for board, menus, simple mode, theme rules, and embedded editors | Keep the quieter green/cream working interface. Status and warning colors serve operational purposes. |
| Office | Live overview, Customers list, Contact Customer chooser, Invoices list, Inventory, Calendar, all three Guides, Assistant, Admin, and Payment form | Mostly consistent. Admin row discrepancy identified; correction remains a draft. |
| Invoice editor and printable output | Source review | Preserve Schadow headings, Teko fields/details, and a clean print background. No invoice was created for this audit. |
| Public checkout | Live default checkout; source for payment-method panels and responsive rules | Current light wordmark surface, green summary, cream panels, and type roles work together. |
| Bank-payment page | Live incomplete-link state and complete source | Older, document-like header differs from the main checkout. Its incomplete-link message is expected without a payment token. |

This is a branding review, not a functional certification. Live visual checks used a desktop browser. Responsive and dark-theme CSS were inspected in source; physical mobile devices, every populated record, payment submissions, and every third-party payment iframe were not exercised. Loading and empty states were distinguished from finished content.

## Recommended next refinements

| Priority | Recommendation | Why |
| --- | --- | --- |
| High | Define one small header treatment using Logo Dark on cream and Logo Light on dark surfaces. Keep the pine as a secondary icon. | The signature wordmark appears on the hero, card, and checkout while some headers still use the older pine-plus-typeset name. These currently read as different identity generations. |
| High | Standardize corners: approximately 12px for controls, 20px for panels, and fully rounded only for pill controls. | Main-site service/contact panels and the bank-payment document have sharper corners than the Office apps and the approved card. Preserve special shapes for artwork and QR functional patterns. |
| Medium | Use Teko, upright, for contact labels and supporting sentences; reserve Schadow for headings. | Some older contact panels use small italic display lettering, unlike the clearer Office and checkout text. |
| Medium | Consolidate the cream, green, brown, gold, border, and text tokens into a shared stylesheet for both repositories. | Similar but independently defined shades make future changes drift. Keep intentionally distinct product, warning, success, and dark-theme colors. |
| Medium | Review small muted/gold labels on cream at actual phone size. | Decorative gold is appropriate for rules and accents, but important small text needs stronger contrast and comfortable sizing. |
| Medium | Bring the bank-payment header, service order, and card shape into the checkout design family. | Its current pine/text header and reversed service order feel older than the public checkout. |

These larger refinements were recorded rather than applied broadly during the audit. The approved business card, its QR side, existing green tones, product designs, and customer font choices were preserved.

## Brand rules to retain

- Schadow Black Condensed for display headings; Teko for interface text; Vintage Signature for the established signature/loading treatment.
- Use the owner's original vector logos without retyping, stretching, or recoloring.
- Brown texture belongs on branded presentation surfaces. Working screens can remain simple cream and green.
- Keep error, warning, success, team colors, swatches, and customer artwork meaningful; do not recolor everything to the brand palette.
- Use the existing verified shared QR implementation for new QR surfaces; do not regenerate the approved business card for this audit.
- Standardize components gradually, validating each page before broadening the change.
