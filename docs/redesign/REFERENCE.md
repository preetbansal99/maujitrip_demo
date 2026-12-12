# Voyara reference audit | 12 December 2026

**Scope.** Phase 2, public-facing layout and interaction only. The [reference](https://voyara-travel.framer.website/) allows public browsing in [robots.txt](https://voyara-travel.framer.website/robots.txt). All 15 entries in the [published sitemap](https://voyara-travel.framer.website/sitemap.xml) were opened in Chrome. Navigation, result cards and the footer corroborated the route families. No booking, contact, newsletter or authentication submissions. The table maps design roles, not redirects or a promise of identical content.

| Reference path | Reference UI | Corresponding MaujiTrip route |
| --- | --- | --- |
| `/` | Train-window search, seasonal grid, feature story, editorial, testimonials, closing invitation | `/` |
| `/destinations` | Centered two-line photo hero, journey cards | `/holidays` |
| `/destinations/[slug]` | Full photo, title left, trip facts, overview and price, gallery and related journeys | `/holidays/[slug]` or `/holidays/packages/[slug]` for a package; `/holidays/destinations/[slug]` for a collection |
| `/experiences` | Switchable stories, tiers, process and FAQ | `/activities`, linked local packages |
| `/about` | Story, team, statistics, testimonial | `/about` |
| `/contact` | Photo, contact details plus inquiry form, locations and FAQ | `/contact`; travel planning at `/planner` |
| `/terms`, `/privacy` | 104px title and 30px section headings | `/terms`, `/privacy-policy` |

All eight detail slugs rendered their own destination heading on the same detail template: `santorini`, `kyoto`, `maldives`, `patagonia`, `marrakech`, `swiss-alps`, `amalfi-coast`, `lake-como`. Use MaujiTrip's own slugs. Two alpine editorial buttons exposed a placeholder slug on the reference; do not reproduce that bug. All eight theme links on the reference target the same catalogue. A real filter or a local theme URL is preferable. Keep existing flight, bus, hotel, guide, account and saved-plan routes; they have no reference equivalents.

## Measured visual system

Chrome CSS viewport 1363 × 936, document width 1348 excluding the scrollbar. Measurements below are CSS pixels at that size, after entrance motion settles unless noted. Rendered image sizes describe three bands: below 810, 810–1420, and 1421+, with 16/28/40px side insets respectively on editorial images. Max content width 1100. These are not physical phone measurements.

| Role | Measured values |
| --- | --- |
| Palette | Canvas #FAF9F6, ink #1E262A, blue-gray #5B8291, selected field #F2EFE9, white sheets. Muted metadata #0D0D0D at 55–72%. |
| Display | Inter Display 500. Home 72/70.56, tracking −.04em, line two ink 50%; inner heroes 96/94.08 with one muted word. Chapter titles 68/68, section labels 40/42, editorial titles 38/41.04. |
| Body | Inter 400 at 19/30.4 for lead copy, 15/21 for metadata. Uppercase eyebrows 12/16.8, 500, tracking .06em. Buttons 15/21, 500. |
| Header | Stays fixed through the footer: top 16, 48px dark circular hamburger, logo pill white 58%, 16px backdrop blur, padding 6/18/6/6, 36px monogram and 10px gap. Wordmark 14px, 600, tracking .32em. |
| Actions | Rounded 52px pill, padding 6/6/6/24, 14px gap and contrast 40px arrow circle. Search is distinct: dark 122 × 56 with magnifier and no separate circle. |
| Footer | White newsletter box 1100 × 225, radius 32, padding 44. Five columns with 56px section gaps, 12px headings at .22em tracking and 15px links on 35px pitch. Copyright/back-to-top row. Centered ghost wordmark 220/187, tracking −.06em and ink 6%. |

## Interaction checkpoints

1. **Home.** Full-width 900px train interior with centered exterior scene. Top badge y=140, two-line heading y=199, description y=366, search y=422. The scene blends to the page color near its bottom. At scroll 599 the hero picture was at y=−599 and navigation stayed in place; no evidence of a pinned hero or an extra parallax offset in this sample.
2. **Navigation.** The hamburger opens a full-window cabin and lake scene. Five left-aligned links reveal in sequence, 52/56.16 with 4px gaps. The brand and close control remain on the same header grid; the planning action and contact line follow the links. Clicking the control again restores the page.
3. **Search.** The 940 × 78 white pill has 8px internal padding and shadows 0 20px 60px at 12% black and 0 1px 3px at 6%. Fields highlight over 250ms and the group over 300ms. The destination field opens an editable list with thumbnails; choosing a location updates the field and closes it. Date options include two months, a flexible view, ±1/3/7 days and clear. Travellers use adult and child steppers, initially 2/0. An unfiltered search opened eight linked journeys in a scrollable panel below the bar, with active criteria and a close control. White picker: radius 28, padding 24, 13px below bar, minimum 12px clearance from viewport bottom. Location panel 460px; results span the bar. Date chips and prices require actual data; never generate availability from a photo.
4. **Cards.** Eight categories followed by a thin rule. The grid is 3 + 3 + 2 stretching to fill each row, gap 24. Home image height 300, radius 22, badge top left inset 14, heart top right. Under a fine pointer the whole link rose 6px and image scaled to 1.06 within its crop. Mid-spring readings −6.046px and 1.06046 settled back to target. Text remains outside the image. Four benefits follow in a 100px white strip with radius 28 and 44px icons.
5. **Feature stories.** Four labelled progress controls under a 782px alpine panorama; the active image and caption changed at rest. On the experiences page, selecting the middle of three controls replaced the arrival scene with dinner. Label, title, description and CTA rise separately from +26px and opacity 0. Later badges start +16px, editorial copy +40px, and price sheet +50px. Use transform/opacity, disable motion for reduced motion and reserve hover behavior for fine pointers.
6. **Detail.** A 940px photo treatment holds 150/135 display type (−.055em), a 16px aside and four 87px frosted fact cells with a 12px gap. Overview at +96px uses 660/420 columns; the 30px-radius white price sheet has 30px padding. Contact instead uses a 700px photo and 440/600 columns, 60px gap; its two-column white form has 36px padding and 32px corners.

**Evidence limits.** Public DOM, computed styles and visible interaction states only. The available browser did not expose viewport emulation, dark-mode forcing, CDP traffic or HAR capture. Mobile, 1440px, dark-theme pixel match, endpoint equivalence and exact transition timing are not certified here. Compare timing separately with the owner-supplied recording. This file is a reference audit, not a deployment test or a licence to copy photography, testimonials, prices, third-party scripts or assets.
