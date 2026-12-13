# What to fix next

1. **Closed in this handover:** Updated the root README for Groq, linked the agent index from `START-HERE.md`, flagged the legacy project brief and updated the live planner release status. Treat older specs and QA notes as dated evidence, not current setup instructions.
2. **Fix the catalogue verification baseline:** `node scripts/catalog/check-pin.mjs` fails because Studio’s frozen read snapshot and the older normalized pin represent different captures. Review [catalogue boundaries](05-DATA-AND-ACCOUNTS.md) and the refresh evidence before deciding whether to generate a matching reviewed pin or make the separate-edition contract explicit. Validate row/itinerary consistency and avoid a silent data rollback.
3. **Finish release verification:** Start the loopback Worker in a supported environment and run the route sweep in [07 QA](07-QA.md). Do not change route code based on the Wrangler startup error alone.
4. **When asked for planner evidence:** The owner reported the deployed planner working after quota reset. This is not structured evidence of every trip scenario. Next approved check should take a representative conversation (15-day Bali, three friends, no cap, then ask to change days), and record only the synthetic scenario outcome plus sanitized server result. Don't spend quota re-running “hello” without a reason.
5. **When a real quota incident recurs:** Identify whether Studio's daily/rolling guard or Groq emitted the limit before proposing a fix. Daily quota is intentional for the demo. Do not weaken it or use paid fallback without a new decision.
6. **Expected limitations, not bugs:** Frozen prices, no transactions, no physical-device QA claim, and no automated billing-tier guarantee. Don't present them as completed production features.

Start with the narrow item the owner asks for. Avoid redesigning unrelated services or reopening previously fixed behavior without a repro.
