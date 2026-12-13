# Start here: MaujiTrip Studio prod3

Baseline: GitHub `preetbansal99/maujitrip_demo`, branch `prod3`, commit `e0f4c496782a28f61b598fa7967059a81b38fc94` (13 December 2026 audit). [Open the pinned source](../../README.md). The published planner is at [MaujiTrip Studio](https://maujitrip-studio.luckyyew64.chatgpt.site/planner).

[Full index and code map](index.md) · [Owner decisions](my%20decision.md) · [Production checklist](production.md)

**Agent prompt:** “Work from MaujiTrip's `prod3` branch. Read 00 and 08 first, then only the topic note that matches the task. Reproduce before editing. Make the smallest fix, rerun its check and show the diff. Don't push or publish unless approved.”

| Task | Read next |
|---|---|
| Run/build locally | [01 Setup](01-LOCAL-SETUP.md) |
| Find a route or component | [02 Code map](02-CODE-MAP.md) |
| Planner fails or repeats questions | [03 Planner](03-PLANNER.md), then [04 Groq](04-GROQ-OPERATIONS.md) |
| Bad inventory, fares, accounts or saved trips | [05 Data](05-DATA-AND-ACCOUNTS.md) |
| Design, motion, mobile, navigation | [06 Design](06-DESIGN-AND-MOTION.md) |
| Test, reproduce or release | [07 QA](07-QA.md), [09 Release](09-RELEASE.md) |

Use code/tests at the pinned commit when old docs conflict. The root README still mentions OpenRouter and the older project brief describes a scripted baseline; neither is the current Studio system. These notes supplement the repository. Follow the current code and tests if an older note disagrees.
