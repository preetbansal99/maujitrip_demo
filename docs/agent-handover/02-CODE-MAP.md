# Code map: trace from what the traveller touched

| Symptom | Start here |
|---|---|
| Search, homepage, header or footer | [app/page.tsx](../../app/page.tsx), [layout](../../app/layout.tsx), [Header](../../components/Header.tsx), [MobileMenu](../../components/MobileMenu.tsx), [Footer](../../components/Footer.tsx) |
| Flights, hotels, bus, activities | `app/{flights,hotels,bus,activities}/page.tsx`, then [shared service page](../../components/studio-services/ServicePage.tsx) |
| Packages, editorial, detail URLs | `app/holidays`, `app/blog`, `app/flights-routes/[slug]`, [discovered route manifest](../../docs/research/discovered-routes.json) |
| Chat messages, composer, retry, drafts | `app/planner`: [conversation](../../app/planner/PlannerConversation.tsx), [composer](../../app/planner/TripComposer.tsx), [state and network](../../app/planner/chat-store.ts), [reply rendering](../../app/planner/TripReply.tsx) |
| Planner errors | [Live handler](../../app/api/ai/planner-live/route.ts), [context](../../lib/ai/live-chat-context.ts), [Groq transport](../../lib/ai/groq-transport.ts), [quota](../../lib/server/live-ideas-quota.ts) |
| Catalogue, account, saved trips | [public catalogue](../../lib/server/catalog.ts), `app/api/account`, `app/api/plans`, [D1 schema](../../db/schema.ts) |

Start with the route and its first-hop dependencies. Read modified files and linked tests before looking elsewhere. `/api/ai/chat`, OpenRouter and the local estimator have legacy coverage; do not mistake them for Studio's main Send path.
