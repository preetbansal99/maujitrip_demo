# MaujiTrip Studio: Project Design Brain

**Branch:** `prod3`. Start here before changing an existing page or adding a new one. Decisions below describe the released Studio redesign unless labeled **proposed**. The private Studio and the original demo are separate; do not publish changes across both.

## Brand and layout
- Editorial travel, not a booking dashboard: original destination photography, a warm paper canvas, restrained charcoal type, generous gaps and clear hierarchy. One focal point in each section. Avoid sparkles, gradient-heavy cards, glass everywhere, decorative counters, and unverified testimonials or ratings.
- Use existing tokens in `app/traveller-shell.css`: paper near `#faf9f6`, ink/accent near `#1e262a`, muted `#58605f`, line `#dedfdc`; Inter Display Medium for headlines and Inter for body and controls. Use `--v-display`, `--v-font`, `--v-flow` (1100px content cap), and `--v-gutter` rather than a second palette or typography system. Use one H1, calm small labels, and dark-on-paper controls.
- Use full-bleed photographic heroes with a soft paper fade on editorial pages; keep product tools quieter. Put images on the site, compress to WebP, reserve size before they load, and document provenance. Never use the reference site's branding, photos, or CDN.
- Keep shared `Header`, `MobileMenu`, `Footer`, and `Wordmark`. Keep the fixed compact nav on scroll, use the full-screen landscape menu rather than a drawer, and reserve the masthead height on quiet pages. Menu opens with Enter/Space; Escape closes and restores focus. Use the wordmark slot and favicon when the owner provides the final logo; do not bake the logo into hero art.

## Pick a template, then wire it
| New page | Copy the structure of | Preserve |
| --- | --- | --- |
| Editorial / landing | `app/page.tsx`, `components/journey-home/` | Hero → discovery → story → next action, not an exact reference clone |
| Destination / detail / guide | `app/holidays/`, `app/blog/` | Existing catalogue or guide data, local links, real slugs, photo card and route patterns |
| Search / service | `components/studio-services/ServicePage.tsx`; `app/flights/`, `app/hotels/`, `app/bus/` | Shared compact hero and paper results; native GET forms, date and party context, route details and honest empty states |
| Experience discovery | `app/activities/` with the same service shell | Actual package inclusions, destination filters and links to source itineraries; no independent tickets |
| Planner / account | `app/planner/`, `app/account/`; [Studio planner handoff](docs/redesign/PLANNER-STUDIO.md) | Studio paper and type; one guest-ready composer, optional budget, private saved trips; no model picker |
| Contact / policy | `app/contact/`, `components/StaticInfoPage.tsx` | Shared editorial shell, readable text, draft-only contact unless delivery is implemented |

For service pages, use the common [service design rules](docs/redesign/SERVICE-PAGES.md) but preserve the controls that the service actually needs: airport/round-trip, stay dates/rooms, bus direction, or experience filters. Keep search immediately usable and reveal only secondary copy. Add a useful inbound link from the right parent page and a clean return route. Add primary navigation links only when they are top-level tasks. Demo prices are indicative; dates are preferences, not inventory. Do not invent a booking, payment, shipment, marketing signup, or live model response.

## Planner design (preview until approved for release)
- Use the scenic Studio welcome only for an empty chat; keep conversation and itinerary views quiet, with persistent trip context and a reachable message box. Never delay the composer for an entrance animation.
- Make planning suggestions, published evidence, and sample estimates visually distinguishable. Keep service-to-planner drafts editable and unsent; places with catalogue links but no package data can only get unpriced guidance.
- **Candidate, live-only chat:** Send and Regenerate use the pinned Groq model on a Free-plan organization, with Groq data-use notice before Send. Surface outages with an inline retry status, not a scripted message or a model picker. Old transcripts stay readable and are not forwarded silently. Model text never grants pricing or booking controls.
- Follow [the chatbot kit release gate and verification list](docs/redesign/PLANNER-STUDIO.md) before publishing.

## Motion
- **Shipped:** Page-open hero timing is badge → both headline lines as one → supporting line → search; heading wait 317 ms, rise/fade 617 ms. Menu landscape settles from ~1.075× over ~1.32 s; links arrive in order at 167/250/300/383/450 ms. Carousel image crossfade is ~1.15 s; copy and slide controls stay independent. Use existing patterns before adding variants.
- **Implemented in the scroll-motion update:** Normal native scroll; the landscape or section appears before the copy rises and fades. Home collection heading, benefits, stories, landscape and FAQ intro, plus About copy, use the shared one-time viewport reveal in `components/StudioScrollReveal.tsx`. Use this pattern rather than adding a separate scroll library. See [scroll reveal recipe](docs/redesign/SCROLL-REVEALS.md). Do not duplicate page-open animation on every section or simulate scroll smoothing.
- Animate opacity and transform. Keep button hit areas and header steady. Gate hover motion to fine pointers; honor reduced motion. No hidden content if scripts fail, and never require motion to read, click, or tab to a control.

## Definition of done
- Check first paint, 375/768/1440px layouts or nearest available, overflow, typography contrast, keyboard, touch, and reduced motion. Use both slow scrolling and a fast jump. Verify navigation through real user entry points and at least one empty/error state.
- For planner changes, replay Bali / 15 days / 3 friends / no budget cap. Don't ask for budget again or offer an incompatible five-day package; don't invent a quote.
- Label each new rule **shipped**, **observed**, or **proposed**. List the changed files, evidence, and any remaining mismatch in `docs/redesign/`; update this brain only when a reusable project rule changes. A style match isn't evidence of pixel or motion parity.
