# MaujiTrip demo: earlier design direction

> Historical reference, not the current Studio style. For new Studio work start with [design.md](docs/agent-handover/design.md) and [project_design_brain.md](project_design_brain.md). Do not reintroduce these earlier tokens on Studio pages.

An editorial travel catalogue with a useful search desk. Use the published information to help visitors decide what to explore, not to imitate a live booking engine.

## Use on every page

- Paper `#fbf8f1`, ink `#17322c`, rust `#a64226`. Use the tokens from `app/premium-foundation.css` rather than reintroducing section-specific accent colors.
- Georgia for expressive headings, local Inter for forms and supporting text. Let a headline, an image, or a form be the dominant element; do not give all three equal visual weight.
- Use hairlines and spacing to group related information. Reserve a solid high-contrast CTA for the next useful step. Prefer real labels such as “Search flights” to generic prompts.
- Keep price basis, snapshot dates, and limits close to the result they qualify. The trip planner estimates, and the travel pages show published listings. Do not imply reservations, live prices, or payments.

## Interaction and performance

- Navigation uses `components/PageLink.tsx` and real anchors. Preserve native GET form routing and no speculative route fetches: controls must not wait behind the client router.
- Motion is feedback: open a menu, acknowledge a press, or reveal a result. Keep entrance transitions short, use opacity and transform for movement, and honor reduced motion. No blocking intro, background loop, animated blur or scroll hijacking.
- Keyboard focus must be obvious with motion on or off. Keep native form labels and explicit empty/error states. Check at phone and desktop widths.
- Prefer local responsive WebP, lazy-loaded below the fold. Do not add animation dependencies or remotely hosted fonts for polish.

## Inputs

Adapted from Preet's `my-workflow` revision `b36483f8`: Unslop, Hallmark editorial and catalogue layouts, Emil design engineering, Fixing Motion Performance, and the Enterprise Chatbot workflow kit. Their ideas are references; this checkout does not install or execute the workflow repository.
