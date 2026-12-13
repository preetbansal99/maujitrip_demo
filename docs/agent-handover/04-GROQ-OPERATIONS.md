# Groq and quota troubleshooting

Use Sites server Secret `groq-apikey`, with an organization the owner confirmed is on Free. Never print, commit, or paste its value. Model: `openai/gpt-oss-120b` at Groq's OpenAI-compatible endpoint. The model ID itself does not enforce free billing. No paid provider/fallback, automatic retry or model selection.

Studio allows **12 attempts per guest/account bucket and 40 sitewide per UTC day** (05:30 IST reset). It separately reserves **up to 24 starts and 7,000 estimated tokens per rolling 65 seconds** across Studio. Reservations bound framed input at 2,200 estimated tokens and completion at 192/768 depending on request type. Check [Groq's organization limit docs](https://console.groq.com/docs/rate-limits) and account Limits; other apps using that organization are outside Studio's counters. Do not raise or clear quotas to get a test through.

| What you see | What to check |
|---|---|
| “Daily limit” or “wait a minute” | Match Studio daily/rolling logs; upstream may never have been called. |
| 429 with Groq upstream HTTP 429 | Provider limit, not proof Studio's own cap was reached. |
| Outdated-client 409 | Refresh the client; don't replay old provider history. |
| No credential/rejected auth | Check exact secret name, correct deployment and free-org key via metadata, never inspect its value. |
| Quota store unavailable | Check D1 `DB` and applied migration `0005`; don't hand-edit production state. |
| HTTP 200 upstream but no assistant bubble | Check validated-reply event; invalid, incomplete or empty completions aren't success. |

Correlate the UI failure with the server timestamp and a matching sanitized event; don't log messages, auth headers, cookies, or upstream response bodies.
