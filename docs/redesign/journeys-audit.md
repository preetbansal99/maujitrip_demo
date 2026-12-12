# Catalogue entrypoints

React server-rendered 135 route+query variants against the reviewed catalogue. Test harness loads the actual page, client components and TS data readers. Only surrounding shell, Next adapters and CSS imports were isolated; this is not an HTTP, visual or browser test.

- 9 index paths: /about, /flights, /bus, /activities, /hotels, /holidays, /packages, /blog, /blogs
- /flights-routes/[slug]: 2 corridors
- /blog/[slug]: 12 guide entries
- /holidays/[slug] and /holidays/packages/[slug]: 16 trips × 2 aliases
- /holidays/themes/[theme]: 6 categories
- /holidays/destinations/[slug]: 68 published areas, including valid empty results
- Additional query checks: Goa holiday results → Goa Family Getaway with 3 adults, 2 children, January 25–28 and ±3-day preference; Bali without a catalogue match → planner link; round-trip BLR–DEL; Goa stays; Chennai–Hyderabad buses.

Each initial response has one H1. All 28 distinct rendered image URLs resolve to local files. TypeScript: clean. Scoped lint: no errors, 21 native img warnings, serving optimized local WebPs without an image service.
