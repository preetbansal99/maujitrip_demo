# MaujiTrip planner: regression and interaction checks

Use `/planner` for chat, `/planner/saved` for the account archive, and the link returned by **Save trip** for the private itinerary. This is a demo backed by catalog rules, not a live booking system or an OpenAI product. The conversation list belongs to this browser, not the signed-in account. Saved trips and travel preferences belong to the account, not to the browser list.

## Why these checks

The earlier planner kept one line of draft text, always selected the first restored chat, and sent **Retry** through the same handler as a new question. A partial legacy itinerary could break rendering, and typed contact details could enter browser history before a safety check. Moving the guided interview to the API also exposed a separate issue: bare numbers such as `4` and `2` did not reliably advance the flow.

The applicable ideas from `my-workflow` revision `b36483f8` are the assistant UI thread, composer input and action-bar references under `chatbot/ts-saas/skills/assistant-ui-primitives`, deterministic server calculations and data minimization in `chatbot/core/rules/chatbot-production-guardrails.md`, and repeatable multi-turn examples in the evaluations overlay. These are design and test references. This demo does not install the workflow kit or claim production compliance.

## Repeatable checks

From the project root, with project dependencies installed and Node 24:

```sh
node scripts/qa/planner-chat.mjs
```

The suite runs the actual conversation adapter against the actual chat handler in memory. It exercises React markup, including restored conversation fixtures, and runs the planner SQL migration and snapshot queries in a disposable SQLite database. Test doubles replace browser storage, hydration status, site chrome, framework navigation, account identity and Cloudflare's database interface. Only the local chat handler can receive a fetch; unrelated fetches fail. These tests neither access a hosted account nor create a remote booking, login, saved trip or provider request.

- **Shell and messages:** empty composer and hints, busy/Stop control, selected thread after reload, user and assistant turns, visible copy action, a four-day itinerary followed by a hotel comparison without a second itinerary.
- **Golden routes:** `Plan 4 days in Goa for 2 adults from Mumbai under ₹45,000` returns a sample total of ₹30,794. Guided `Goa → 4 → 2 → 50000` and the corresponding button choices use Delhi and return ₹45,994. The difference is the sample transport allowance. Recalculate expectations if the underlying catalog changes, not simply to silence failures.
- **Coverage:** each starter destination is followed through four days, two adults and ₹50,000; if that is insufficient, its suggested budget increase must produce a plan within the corrected budget. Check cost breakdown, booking refusal, interrupted request/replay, incomplete old cards, blank input and synthetic sensitive-text cases.
- **Storage:** verify signed-out behavior, private preferences, canonical save and repeat-save deduplication, list, open, another synthetic owner's empty list, remove, and not-found behavior. Price and trip length must match across chat, snapshot and rendered detail. Raw transcript text is not a saved-trip field.

## Browser acceptance checklist

These are interactive checks, **not** a claim that rendering markup exercises a browser. Use a disposable local preview and synthetic prompts only.

| Action | Expected result |
| --- | --- |
| Open an empty planner and toggle the sidebar. | One clear compose area and visible demo caveat. No inactive sidebar controls in the tab order. The home link works. |
| Type spaces, then a two-line prompt using Shift+Enter. Press Enter once. Repeat with an IME composing text. | Spaces cannot send. A newline does not submit. Enter sends once outside composition. The answer is anchored near the question, not at the foot of a long itinerary. |
| Open **Add trip details**. Choose Goa, then the day, traveller and budget chips. Ask **Compare hotels**. | A single answer per turn, price basis visible, newest suggestions only, no duplicate quote on comparison. The composer stays available. |
| Create a second chat, search for an older message, switch, reload, then cancel and confirm a deletion. | Search filters history and handles no matches. The last selection is restored. Deleting a local chat never deletes its saved trip. |
| Interrupt a local request or disconnect the preview briefly, then retry. Switch threads during a pending answer. | No stuck spinner or duplicate question. No late answer appears in the wrong thread. **Regenerate** uses the state before the last question. |
| Use `qa@example.invalid` as a synthetic draft. Try a normal trip afterward. | The first draft is blocked before transmission or history. The valid draft submits. This check is not an exhaustive personal-data filter. |
| Open the archive, preference sheet, copy and speech controls. | Login prompts or account-specific content as appropriate. Sheet can close with Escape. Clipboard or speech denial has a visible fallback. |
| At 320, 390, 768 and 1280 CSS px, repeat on a long answer, then open a drawer and use Escape. | No page-level horizontal scrollbar, cut-off prices, double navigation, obscured text or covered composer. Focus returns to the trigger. Confirm keyboard fit separately on a real phone. |
