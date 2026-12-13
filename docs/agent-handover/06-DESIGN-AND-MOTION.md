# Design, motion and responsive edits

Read [project_design_brain.md](../../project_design_brain.md) before UI work; then look at the nearest existing page family. Reuse the shared header/footer, typography, warm paper/ink palette, navigation behavior and existing components. The reference is Voyara plus the owner's recording; the project uses its own media. Do not claim pixel parity or replace the logo before the final asset is approved.

Read [measured video timings](../../docs/redesign/VIDEO-MOTION.md), [scroll reveals](../../docs/redesign/SCROLL-REVEALS.md), and [service patterns](../../docs/redesign/SERVICE-PAGES.md) only for the area you touch. Preserve native scrolling; the slow effect comes from reveal timing, not slowing the visitor's wheel. Prefer the existing [scroll reveal component](../../components/StudioScrollReveal.tsx) over new global effects. Protect reduced motion, focus and readable content if the reveal never runs. Verify the sticky header, keyboard dismissal, and 375px/768px plus desktop; desktop emulation does not verify a physical phone's keyboard.

The planner is a working tool, not an editorial hero: one ready-to-use composer, no delay on input and no duplicate site header over the workspace.
