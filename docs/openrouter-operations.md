# MaujiTrip: free trip advice in the main chat

Guests can use the planner immediately. An eligible signed-in send, such as “What should I pack for Delhi?”, can return live advice in that same reply. There is no model picker or secondary AI request button. The app sends a canonical city and fixed topic, not the raw prompt, chat history, budget or account details. Quotes and catalogue facts are computed or retrieved by the app and never estimated by OpenRouter.

## Preview and sign-off

1. Use the isolated preview and separate local data. Guest replies, valid requests, fallbacks and the UI can be tested with no secret; mock-provider checks never prove actual OpenRouter access.
2. The backend binding is a **secret** named `openrouter-api-key` in Sites Variables. The legacy server-side alias `OPENROUTER_API_KEY` is also supported. Do not copy the production secret into preview files, Git, local logs, chat, or the browser. Do not change the live demo or its variables to test a preview.
3. A separately approved preview or live smoke requires its own valid secret binding and a real signed-in demo session. In `/planner`, submit “What should I pack for Delhi?” using the composer. A visible AI suggestions label and validated provider result for that same turn are the evidence. A configured status or sample itinerary is not sufficient.
4. Confirm zero-price limit and the fixed `openrouter/free` routing, no provider retries or paid alternatives. Verify the last good version and compatible D1 migrations before approving release.

The legacy live-ideas status endpoint indicates configuration only. The composer is the supported request path for replies.

## Limits and recovery

- Quota: 5 provider attempts per account and 40 per site per UTC day. An upstream failure can consume an attempt; no automatic retry or paid fallback.
- Missing credentials, free capacity, or an eligible session must not prevent local planning. Keep the local answer, don't present it as live, and avoid exposing credential or provider error details.
- To disable after an approved release, remove only the named secret and apply the revised Variables in a new deployment. If a key is exposed, revoke it in OpenRouter. For a release regression revert the app version independently of D1 state and Variables; never rewrite already-applied migrations.
