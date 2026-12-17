# CARE visual system

## Identity and rights

The user-supplied reference/images for ui/Minimalist Green CARE Emblem.png is the source for public/care.png. Both SHA-256 digests are E8E8AB2FD7009E174FE52FD950DA6C93B7373C179FB8DE5A70791E860BD899BB. The file is a 1254 × 1254 opaque raster. CareLogo uses the original pixels cropped by an SVG viewBox. A colour matrix adjusts paper opacity while preserving the RGB channels. Sampled forest and olive interiors were approximately #214426 and #73814C. The masks reveal existing lines and never draw replacement artwork. The end state uses the unmasked source with the paper filter. No third-party marks, reference photographs or branded water video are shipped.

## Type and colour

Inter Variable handles navigation, labels, ingredients and instructions. EB Garamond Variable handles headings and product names. Aboreto accents the period headings. Installed Fontsource packages supply local fonts under the SIL Open Font License. See each package LICENSE. Lucide supplies thin outline icons under its ISC license with bundled icon notices. Product photo credits and reuse constraints remain in the local PRODUCT_VERIFICATION.md report and [data sources](DATA_SOURCES.md).

The single source for tokens is src/app/globals.css. Tailwind maps paper, botanical, serif and sans to the same variables.

| Role | Value |
| --- | --- |
| Page, surface, raised | #F6F5ED, #FCFBF4, #FDFCF7 |
| Glass | rgba(250,249,233,.77) over a 23px backdrop blur |
| Text, secondary, muted | #173E2B, #3F5345, #596256 |
| Primary, secondary action | #123F2B, #E9ECDF |
| Border, focus | #C8CEBD, #30593C |
| Selection, hover, disabled | #DBE3D0, #E4E8D9, #D8D5C7 |
| Success, warning, error | #19532E, #704C17, #872F20 |
| Sage, linen | #A1AD92, #E6DDD0 |

## Opening and authentication

OpeningExperience serves the root and login routes. The opening uses sessionStorage only for a seen flag within the browser tab. Supabase still handles authentication. Signed-in visitors go to My Profile. The skip control, reduced motion, explicit signup, expired links and password changes avoid the full wait.

| Time in seconds | Treatment |
| --- | --- |
| 0–0.8 | Water fades in |
| 0.5–2.8 | Curved stroke mask travels from the head through the loop and bowl |
| 1.2–3.3 | Branches extend outward and circles appear at their terminals |
| 2.3–3.6 | Original lettering comes into focus as one group |
| 3.6–4.5 | Complete mark holds |
| 4.5–5.25 | Mark settles above the authentication controls on the same surface |

WaterBackground uses an original WebGL fragment shader. Two moving wave fields displace a noise surface. Their folds concentrate warm light over a sage bed. The long axis is capped at 1200 rendering pixels and motion targets at most 25 frames per second. The WebP poster was captured from the shader. It remains visible on reduced motion, slow frames or unavailable WebGL. Animation callbacks and GPU resources are released on unmount. Signed-in pages have no water canvas.

## Components and accessibility

Workspace styles live in src/app/workspace.css. AppNavigation uses a top bar and changes to fixed bottom links at 760px. Active links use aria-current and heavier type. The content width caps at 1240px, or 1010px for reading and editing. Form controls use 14px corners and visible outlines. Cards use 21px and larger surfaces 26–30px. The assessment groups existing profile fields into eight sections and keeps Save available. Product grids fit columns of at least 265px where space allows. Desktop chips and a compact mobile selector share one filter state. Product photos use contain sizing. Unavailable images are identified in text.

Native dialogs support keyboard dismissal and focus containment. The scan frame sits over the live preview. Manual entry transfers focus back to the barcode field. Routine periods use labelled sections, icons and separate linen, sage and stone tones. Ingredient details expand with native details controls. Status and alert messages remain textual. Reduced motion disables decorative animations and transitions.

## Screenshots and checks

[Opening](docs/ui/logo.png) · [Desktop login](docs/ui/login.png) · [Mobile login](docs/ui/login-mobile.png) (signed-in screenshots stay local)

scripts/smoke.mjs exercises the session intro. scripts/ui-browser.mjs checks 375, 390, 768, 1024, 1440 and 1920px in Chrome and masks the temporary account email in captures. Run the latter against a configured development project only. It creates a temporary user, checks authenticated flows and removes that user. Browser checks complement manual review and do not certify WCAG compliance.
