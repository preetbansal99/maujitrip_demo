# Preview decisions (historical)

> The signed-in OpenRouter preview below was superseded. See the [owner decision log](../agent-handover/my%20decision.md) and [current planner contract](../agent-handover/03-PLANNER.md).

User approved an isolated MaujiTrip planner preview, with a clean ChatGPT-style interface. The subsequent seamless-flow requests supersede the enable button, model picker, and consent-interstitial proposals in the review drafts. This is a single-company demo, not production enterprise infrastructure.

- Main Send is the only turn action. Guests can start planning immediately. The planner does not interrupt them with login, provider, or model prompts.
- A short visible data-use note by Send explains that eligible signed-in requests can send only the destination and travel topic to a free AI provider. Sending an eligible turn is the only trigger; never make a model request on mount, sign-in, navigation, history loading, or passive suggestions. No conversation or personal account details leave for the model.
- Only a valid demo session and exact first-party Origin can use the provider from this public-facing demo. Guest planning and business facts are deterministic. If configured, eligible signed-in advice uses `openrouter/free` only, with zero-price restrictions and no paid retry or fallback.
- Preserve quote calculations and session handling as first-party operations. Treat Delhi as a valid travel context independent of whether a catalogue package exists. Do not invent availability, fares, claims, bookings, refunds, or source links.
- Preview evidence must separate local UI, simulated provider outcomes, and a real signed-in provider success. No changes to production audience, environment variables, or public live release. Git staging/commit/push remains a separate kit approval gate.
