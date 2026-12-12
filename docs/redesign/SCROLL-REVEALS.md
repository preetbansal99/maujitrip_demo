# Scroll-triggered text reveals

Status: **implemented and checked in Studio browser preview**. Home editorial groups and lower About copy now use a shared one-time scroll reveal. The opening and carousel keep separate timings.

| Recording | Observed |
| --- | --- |
| ~1:27.7–1:28.0 | “Feel the mountains” fades into legibility even while the page nearly stops. Photo and story copy follow. |
| ~1:34.4–1:34.8 | Landscape is visible first, then “Slow down” fades and rises. |
| ~1:46.5–1:47.1 | About copy reveals before its CTA; stats stagger left to right. Scrolling back to the same content doesn't replay it. |

These ranges are approximate from 60 fps footage sampled every four frames. They describe visible progress, not the reference's exact CSS duration or viewport threshold.

## Reusable implementation recipe
1. Separate page-open, viewport-enter, carousel, and native scroll behavior. Keep browser scroll unmodified. Reveal words in natural groups (heading lines, supporting paragraph, CTA), not as a typewriter or letter animation unless evidence shows it.
2. Wrap only selected section content with a shared reveal primitive; don't wrap a whole page, sticky navigation, or primary above-fold controls. Initialize a shared `IntersectionObserver` after hydration; as a starting point, trigger once at 10–15% visibility or a modest bottom margin. For tall sections observe the copy group, not the entire hero. Unobserve on first reveal; disconnect on cleanup.
3. Start with 12–24px translateY and opacity, 450–650ms ease-out, 70–120ms between related elements. Let the photograph load normally. Tune against the actual frame sequence, not these defaults. No scroll hijacking, layout shifts, artificial load times, blanket blur, or hover movement that changes the target.
4. Render content visible on the server and without JS; apply pending states only to offscreen groups once the observer is active. Immediately reveal on focus or deep-link entry; use no reveal animation with reduced motion. Don't let an animation block a CTA or keyboard focus.
5. Compare at the same viewport: capture before entry, first change, mid-reveal and settled. Track an adjacent landmark to separate page movement from reveal. Stop scrolling halfway, reverse, jump by anchor, and check keyboard focus and mobile. Keep documentation wording precise: observed/implemented/verified are separate.

## Studio verification

- Controller: `components/StudioScrollReveal.tsx`; styles: `components/studio-scroll-reveal.css`. Below-fold groups trigger at 10% intersection with a 4% bottom inset. Copy uses a 500ms rise/fade (540ms over the landscape), with 80ms stagger steps. The photo and normal page scroll stay independent.
- In desktop Chrome, the editorial heading was partially opaque on entry (0.46), then fully opaque after settling. On landscape entry the badge was visible before the heading and CTA; all reached full opacity without further scroll. Scroll-back retained the completed state. FAQ expansion and keyboard focus worked without waiting for animation.
- The reduced-motion media rule and JS guard bypass the effect. This was not a physical-device or pixel-identical motion comparison.
