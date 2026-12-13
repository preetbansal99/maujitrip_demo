# MaujiTrip Studio design guide

**Use this for `prod3` UI work.** Checked against source `e0f4c49`, 13 Dec 2026. Build an editorial travel guide with a working search and planner, not a wall of booking widgets. Let one photograph, heading or task lead each section. Use warm paper, ink, and space instead of sparkles, decorative metrics, heavy gradients or a second theme. A traveller should be able to act before the animation finishes.

## Find the right template

Read [the project design brain](../../project_design_brain.md) and the row relevant to the change. Older Georgia, green and rust guidance predates Studio. Use the current styles below. The references are not assets to redistribute.

| Change | Start in this code | Keep intact |
|---|---|---|
| Homepage or editorial feature | [Home](../../app/page.tsx), [home styles](../../components/journey-home/home.css) | One H1 with a quieter second line. Photograph behind the opening copy, search, collection, then stories and the next useful action. |
| Destination, package or guide | [Journey styles](../../app/journeys.css), `app/holidays/`, `app/blog/` | Real catalogue slugs, working return links, truthful price basis beside the amount. No made-up amenities, availability, reviews or ratings. |
| Flights, hotels, bus, experiences | [ServicePage](../../components/studio-services/ServicePage.tsx), [JourneyIntro](../../components/JourneyIntro.tsx), [service CSS](../../components/studio-services/service-page.css) | Pass the compact intro, then a single search and server-rendered results. Use native GET, labelled fields, retained preferences, clear filters and a useful no-match path. Do not nest another header or footer. |
| Planner | [Planner entry](../../app/planner/page.tsx), [layout CSS](../../app/planner/planner-studio-layout.css), [planner contract](03-PLANNER.md) | Guest-ready chat. No signup gate, model picker, extra “ask AI” step or scripted fallback. A service link supplies an editable, unsent draft. |
| Account, contact or policy | `app/account/`, `app/contact/`, [reading-page shell](../../app/traveller-shell.css) | Label inputs; keep policy text readable. A contact draft is not a delivered enquiry. Distinguish account-saved trips from browser history. |

**Adding a service:** Put the actual inputs in the appropriate existing ticket scene. Keep the airport swap and return validation for flights, dates and room/party controls for stays, direction for bus, and links to the underlying package for experiences. Search can land at `#ss-content`. Use `.ss-heading`, `.ss-filters`, `.ss-grid`, `.ss-photo`, `.ss-pager` and `.ss-empty` before adding route-specific CSS. Extend the service type if adding a category. Link it from its parent, not just from a direct URL. The demo cannot sell tickets or take payments.

## Shared visual system

[Root layout](../../app/layout.tsx) applies `data-skin="brand"` and loads [traveller-shell.css](../../app/traveller-shell.css) after the older foundation. Keep the custom properties rather than copying computed colors. Local page families have deliberate exceptions.

| Purpose | Implementation |
|---|---|
| Color | `--v-paper` ≈ `#faf9f6`, `--v-ink` / `--v-accent` ≈ `#1e262a` (brand overrides in OKLCH), `--v-muted` `#58605f`, `--v-line` `#dedfdc`, `--v-white` for raised surfaces. |
| Type | `--v-display`: local Inter Display 500 for headings; `--v-font`: Inter for body and controls. Home H1 normally `clamp(57px,5.5vw,72px)/.98`, tracking `-.04em`, balanced lines. Body introduction 19px/1.6. Do not rasterize copy. |
| Width | Center the reading column with `width:var(--v-flow);margin-inline:auto`. Cap `--v-max` at 1100px. `--v-gutter`: `clamp(20px,4vw,40px)`, 28px at ≤1420px and 16px at ≤809px. Home’s `.vh-inner` uses its own 24px/18px margins. |
| Controls | Shared `.v-pill`: 52px minimum height, 40px icon disc. Keep a stable hit area; aim for ≥44px controls. Give focus a visible outline. Use `aria-pressed` for toggles and `aria-current` for the active link. Hover is enhancement only. |
| Media | Use locally licensed WebP with reserved bounds, intentional crops and a paper fade. Prioritize the opening image; lazy-load lower images. Describe informative images and use empty alt for decoration. Record [image provenance](../redesign/journey-credits.md). |

## Navigation and motion, as implemented

- [Header](../../components/Header.tsx) stays fixed while scrolling. Keep the 80px masthead space on quiet pages. For photographic covers, check `coverPages` and the detail-route match before using the overlay. [Wordmark](../../components/Wordmark.tsx) is temporary; when the owner supplies the final logo, update the shared mark and favicon in the layout, not the hero artwork.
- [MobileMenu](../../components/MobileMenu.tsx) is a full-viewport native dialog at **all** widths, not a side drawer. Its 48px trigger opens with keyboard or pointer. Escape restores focus. Keep real anchors via [PageLink](../../components/PageLink.tsx) and the [footer’s](../../components/Footer.tsx) real trip search. Check Back does not reopen the overlay.
- Keep normal browser scrolling. Animate opacity and transform on content, not the page scroll position. Use reduced-motion guards and fine-pointer hover. On service cards the photo scales to 1.04 in 750ms; the ticket submit target stays still. Monitor keyboard focus separately from hover.

| Trigger | Studio timing (delay / duration in ms) |
|---|---|
| Home or shared service opens | Badge or breadcrumb 170 / 450, both heading lines together 317 / 617, supporting copy 430 / 620, search 570 / 650. Home H1 rises 40px with `cubic-bezier(.24,.27,.37,.89)`; no typewriter or font zoom. Service focus bypasses the wait. |
| Menu opens | Photo alone settles 1.075× → 1× in 1317, origin 50% 76%. Prompt starts at 117, links at 167/250/300/383/450 for 550 each; planner CTA at 617, tools at 633. |
| [Destination spotlight](../../components/journey-home/feature.tsx) | 1150ms image crossfade, separate caption entrance. Advance every 8s only when playing and visible. Preserve manual selection, pause/play, keyboard pause, and no autoplay by default with reduced motion. |
| Empty planner | Landscape settles 1.045× → 1× in 1320. Title 317 / 617 and copy 397 / 500, both rise 14px. Never animate the composer into availability. |

### The “slow text” effect

Mount [StudioScrollReveal](../../components/StudioScrollReveal.tsx) once inside the common parent. `ServicePage` already does this. Mark only below-fold copy, not the image, full results list or primary controls:

```tsx
<div data-studio-reveal="story">
  <h2 data-reveal-item="0">Explore the backwaters</h2>
  <p data-reveal-item="1">Choose a route around Alleppey.</p>
</div>
```

[Reveal styles](../../components/studio-scroll-reveal.css) target **direct children**. Copy starts visible server-side. After hydration, the observer arms eligible offscreen groups with threshold 0.1 and a −4% bottom margin. Reveal once: 18px / 500ms, stagger by 80ms for indices 1–3. Landscape: 22px / 540ms. Benefits: 12px / 420ms. Let copy finish even when scrolling stops. Returning must not replay it. Keep focus, fragment jumps and reduced motion immediately readable.

## Responsive and acceptance checks

1. Check 375, 768 and 1440 CSS px, plus the affected breakpoint on both sides. At ≤690px the home search becomes two columns with full-width destination and submit, H1 becomes `clamp(32px,10.4vw,56px)`, and the hero photo uses centered cover. Check open pickers, not just the resting state.
2. Service grids transition 3 → 2 → 1 columns at 960px and 640px. At ≤520px stack endpoints and retain the swap between them. Avoid clipping popovers; verify a long city, empty results and a real detail link.
3. The planner uses a 48rem chat column, a single immediately usable composer and a scrolling transcript. After the first turn remove the scenic welcome. With the keyboard up, prioritize input over artwork. Keep the Groq notice visible before sending, errors inline and retry only where appropriate. Verify jump-to-latest moves the log, not the page.
4. From an actual inbound link test Tab, Enter, Escape, touch, slow scroll, fast jump, reverse and reduced motion. Compare entrance, midpoint and settled views using a fixed landmark. Record route, viewport, evidence and remaining differences. Update the design brain for shared changes.

**Evidence boundary:** [The recorded walkthrough](../redesign/VIDEO-MOTION.md) was desktop only; it showed page entry, not a sign-in sequence. Its measurements informed these CSS choices. The [scroll checks](../redesign/SCROLL-REVEALS.md) and [service tests](../redesign/SERVICE-PAGES.md) cover specific earlier states, not a new device test. No claim of pixel parity or physical-phone verification. Mark new findings as observed, implemented or proposed; list the actual verification separately.
