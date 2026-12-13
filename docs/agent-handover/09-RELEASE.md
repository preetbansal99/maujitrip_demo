# Release and handoff

**Observed baseline:** GitHub `prod3` at `e0f4c496782a28f61b598fa7967059a81b38fc94`; Groq release is deployed on the existing Studio site, and the owner reported replies working. The software audit diff between the GitHub head and the release checkout showed only `.openai/hosting.json` differed. Hosting metadata, secret values and live data are not part of this portable guide.

**Before release:** Show a focused diff and evidence, then obtain explicit approval per the [planner release gate](../../docs/redesign/PLANNER-STUDIO.md). Keep `main`, `prod2`, existing audience, credentials and D1 unchanged unless separately agreed. Do not copy per-site configuration between deployments. Preserve applied migration history; an app rollback is not a database reset. Coordinate disclosure/contract changes so cached clients cannot send to a new provider without showing its notice.

**Next agent's final report:** Name the exact branch/commit, symptom reproduced, files changed, verification result and anything untested. Distinguish local changes, pushed branch, deployed site and actual live-provider evidence. Don't share private deployment logs or keys.
