# Planner, account and saved routes · historical preview

> This is earlier preview evidence, not Groq or current release QA. Use [current verification](../agent-handover/07-QA.md) before interpreting these results.

These utility routes are MaujiTrip extensions, not Voyara parity targets. They retain the existing chat, estimation, saving and identity boundaries. The site shell supplies the temporary wordmark, ink/paper tokens, and display face. The planner uses a fixed, single-composer workspace instead of displaying a second global nav over the chat.

## Reproduction

Run locally with installed dependencies, Node 24:
```
node --import tsx --test scripts/qa/{account-session,planner-deep-link,main-chat,chat-contract,planner-chat,chat-evidence,live-ideas,live-ideas-quota,openrouter-free,planner-optional-budget}.mjs
```

**82/82 passed.** The account fixture uses ephemeral SQLite, a generated password and no network. The service tests intercept the AI provider; they do not prove an external model call. The saved-trip test uses the real schema, save API, SSR detail and list with mock owners. It checks duplicate save, price recomputation, owner isolation, missing records, and removal. Flexible-budget itineraries are free-form suggestions, not saveable quoted trips.

| Managed preview check | Observed result |
|---|---|
| 1363×936 desktop: open planner, press Enter on Add trip details, then Escape | Dialog opened and focus returned to the trigger. |
| New chat: “i wanna to bali buddy” → “can we do 15 days” → “3 Adults (Friends)” → “no limit” | “No budget cap” available. One 15-day outline for Bali, no five-day package or quoted price. |
| Regenerate, refresh and send “no budget cap” | 15 day labels remained; no duplicated itinerary, no renewed budget question. |
| Browse packages → search Bali, then Goa | No current published Bali match in the snapshot; Goa showed Goa Family Getaway. The planner return link worked. Synthetic planner estimates are not catalogue listings. |
| Guest saved trips → account → Sign up by keyboard → continue as guest | Form switched to account creation, guest return restored conversation. No account created in the browser. |
| 375×730 and 768×730 iframe check | Main content and scroll widths 375/375 and 768/768. Bali draft was editable and unsent at 375; plain 768 planner was blank. Phone drawer opened with Enter; Escape returned focus. Clicking Send on the prefilled draft correctly asked for duration. |

Use `/planner?destination=Bali` to open a fresh draft. Only one recognized destination can populate the composer. No automatic submission, credentials or free-form prompt are accepted via this parameter. The active path returns to /planner after leaving the draft.

Limitations: desktop Chromium plus same-origin responsive frames, not physical devices or a mobile keyboard. One four-frame development QA tab crashed; the two-frame planner harness succeeded. One dev hydration warning on /holidays named injected browser-cursor attributes. No external production sign-in, live provider request or pixel-parity claim.
