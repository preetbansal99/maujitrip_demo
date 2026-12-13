# MaujiTrip Studio design handoff

> Historical design evidence. Use the [current handover](../agent-handover/index.md) for the shipped provider and release status.

**Reference workflow:** `preetbansal99/my-workflow`, `web/clone_design`, pinned to `99dab56fdc6a258c680cf81cbf908f9a27bba0fb`. Mode A (owner recording + public reference).

**Source boundaries:** the recording informs timing and visual hierarchy, not public media. No recordings, reference screenshots, HARs, third-party text/logos, credentials, or real account rows belong in the shipping branch. The redesign uses its own imagery and a temporary MaujiTrip wordmark. Do not swap the approved logo elsewhere in the app.

**Implementation boundaries:** redesign existing layouts, not the catalogue and booking rules. Keep the technical controls for free-only, optional signed-in live AI out of the customer interface. No new API key was copied to the new Site.

**Review in isolation:** first paint → opening text/search → menu open/close → package discovery → itinerary → account/saved trips. Verify touch and keyboard affordances separately from hover effects. See the other notes in this folder for the measured motion and route evidence.

## What was verified

- The reference inventory covers 15 public pages, and the owner's full recording was decoded at 60 fps. The motion findings describe observed compositions and timing, separating scroll, route changes and entrance effects.
- Browser preview: homepage search to a real Goa catalogue result; full-screen menu at desktop and at 375/768 CSS frame widths; escape/focus recovery; planner Bali budget, reload and regenerate.
- Server rendering checked 135 catalogue/route variants. The offline regression suite exercises the planner, existing package/price boundaries, and local account/session behavior.
- This is a design translation, not an exact screenshot match. New photography, wording and the functional MaujiTrip route set intentionally differ. The kit's frozen 95% pixel-diff and SSIM/LPIPS thresholds were not certified, nor were physical-device performance or live provider replies.
