# MaujiTrip shell

## Layout and behavior
- Fixed header, 1100px wide maximum, top 16px; the two controls accept clicks, not the transparent region between. Reserve 80px above unillustrated pages.
- Logo: 36px circle and compact uppercase MaujiTrip wordmark. Swap the inline mark in components/Wordmark.tsx and the matching icons declaration in app/layout.tsx. Do not update a screenshot instead.
- Native dialog with invoker commands and legacy JS fallback. Full-viewport lake scene with independent mobile scrolling and a stationary close control. Enter/Space to open, Escape to return to trigger, then Tab/Shift-Tab to navigate normally.
- 60 fps menu entrance starts at 11314; .117s prompt, five links .167/.25/.30/.383/.45s with 24px upward fade over .55s; planner and shortcut row .617/.633s. Forest photo settles from scale 1.075 to 1 around 50% 76% over 1.317s. No slide-out drawer, page-scroll hide, or large hover on letters. Disable animation under reduced motion.
- Editorial or legal pages use lake scene, 34% paper fade, frosted breadcrumb, 96/104px Inter Display title stepping to 42–48px. Contact stores only an in-page draft with copy action; no delivery claim.
- Footer search goes to /holidays?destination=... instead of requesting customer email for a nonexistent newsletter. Keep five column groups, four transport/planner shortcuts, upward scroll link and oversized low-contrast decorative brand text.

## Assets and checks
- Inter Display Medium 4.1 from https://rsms.me/inter/font-files/InterDisplay-Medium.woff2?v=4.1; self-hosted, SIL OFL in public/fonts/inter-OFL.txt. Base Inter from existing project.
- public/images/shell includes two locally generated illustrative scenes, not photographs of bookable properties. Mountain monogram is a new vector.
- Recheck resolved font on /contact and /terms: legacy Editorial.css can override a matching-specificity heading if loaded later. Check modal keyboard restore, viewport overflow, long legal-title wrapping, local draft and footer search. Verify no remote fonts, analytics, booking or marketing side effects.
