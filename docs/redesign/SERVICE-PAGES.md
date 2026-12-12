# Studio service pages

**Implemented in prod3.** These are planning tools, not a second booking site. A
traveller sees the same compact masthead, a destination scene and one search.
Keep the broad photo and quieter text underneath; do not add a separate app
navigation, dashboard tiles or live-booking claims.

## Extend a service

1. Use `components/studio-services/ServicePage.tsx`. Pass a full-width
   `JourneyIntro` with a single H1 in `intro`. Transport and stays put it
   inside the existing ticket scene. Keep native GET, real labels, date and
   party preferences and a working clear/empty path. A fragment such as
   `#ss-content` takes a submitted search past the photo.
2. Children already sit on the 1100px reading line. Use `.ss-section`,
   `.ss-heading`, `.ss-filters`, `.ss-grid` / `.ss-photo`, `.ss-pager` and
   `.ss-empty` from `components/studio-services/service-page.css`. Indicate
   selected links with aria-current and buttons with aria-pressed. Scope exceptions
   to the route. Reserve image bounds and use local WebPs.
3. Let the data determine the layout. Hotels group listings by city; a scene
   is not a photograph of a listed room. Flights and buses lead from visual
   picks to text route lists, not copies of a timetable. Activities link back
   to the package that contains the experience, not an invented ticket.
4. The shared intro mirrors the homepage: breadcrumb 170/450ms, title
   317/617ms, supporting text 430/620ms and search 570/650ms (delay/duration).
   Focus bypasses the delay without replay on blur. Use the [one-shot copy
   reveal](SCROLL-REVEALS.md) on lower headings, never on an entire result set.
   Keep native scroll, static reduced motion, stable hit areas and unclipped
   party selectors. Check 3/2/1 column layouts at 960px and 640px, and the
   stacked travel fields at 520px and below.

## Verification boundary

TypeScript, shared stylesheet parsing and the server-rendered checks in
`node --test scripts/qa/studio-services.mjs` passed during integration.
Those checks cover local links, shared navigation, GET search, unmatched
queries, route pairs, package inclusions and retained preferences. They do
not measure animation, physical devices or availability. Check the menu,
guest picker, swap, native dates, keyboard and reduced motion separately in
the browser before treating a layout change as verified.
