# MaujiTrip · Chat and voice experience

**Phase 2 review draft — not a deployment or test report.** Scope: the existing /planner in the single-company demo. Reference: my-workflow b36483f8, chatbot/core/AGENTS.md and production guardrails, ts-saas/AGENTS.ts-saas.md, ts-saas/skills/assistant-ui-runtime and voice/AGENTS.voice.md. Baseline: hosted source a0d00b8.

## One conversation, one Send

Keep the familiar centred composer, uncluttered transcript, recent chats, saved trips, travel preferences and mobile drawer. The new conversation engine owns one ordered run per thread. A typed question, suggested reply, sample itinerary or retry enters the same primary chat flow. Remove the separate Live AI trip ideas panel and topic dropdown from both response paths. No question should require creating an itinerary or clicking a second “Ask” button. Opening the planner, restoring history or typing must never send a model request.

Place an always-visible mode control next to the composer. Default to **Demo** with optional **Use free AI**. A guest sees “Sign in for free AI” linking to /account, not a broken toggle. The existing “Open planner” link returns to /planner. Signing in is not permission to share data. After sign-in and explicit opt-in, normal Send handles eligible questions without a second action. Do not label ordinary catalogue lookups, greeting, guardrails, deterministic calculations, or provider failures as live AI. Never switch to a paid provider.

**Opt-in copy for the bounded demo:** “Free AI sends only your destination and travel topic to OpenRouter. It doesn’t send your messages, budget or account details. Suggestions can be wrong. No bookings or payments.” Choices: “Use free AI in this chat” and “Stay in demo”. Show this copy only when the payload is verifiably limited to the named fields. The user’s raw message may reach the first-party application, not OpenRouter. No hidden external transcript forwarding. A broader live free-form channel requires its own redaction gateway and updated consent text before use. Display the current mode, enable turning it off, and reset external permission on new chat, identity change, sign-out, session expiry or reload. Never replay a previous message on login, refresh, toggle or recovery. Offer an explicit retry of the last eligible turn.

## Conversation rules and examples

- Acknowledge known facts. Ask one useful question for missing or ambiguous information, never restart the interview. Offer at most three relevant choices plus the trip index. Place the same follow-up in the placeholder if useful.
- “hello” → “Hi! Where would you like to go?” → “delhi” follows a destination question, so treat Delhi as the destination, not the estimator's default departure. “I can help plan Delhi, but there’s no Delhi package estimate in this demo. What would help most?” Choices: “Plan my days”, “What to pack”, “I’m leaving from Delhi”. A signed-in, opted-in traveller's eligible Delhi send can include free-model guidance in that same reply. “What to pack?” must remember Delhi even after a reload; permission is not restored. Never attach a quote or an old destination’s itinerary.
- If the last question explicitly asked for a departure city, “Delhi” sets only the origin. “From Delhi to Goa” fills both slots. If no role is established and two interpretations remain, ask “Are you visiting Delhi or leaving from there?” Preserve existing trip details until corrected. “New chat” and reset clear both kinds of context.
- Store validated guidance destination separately from a priceable destination and from departure city. No server-side estimate without supported destination. Unknown destinations get a candid limitation and a practical next step; show the option to draft an enquiry rather than implying a human was reached.
- “Plan 4 days in Goa for 2 adults from Mumbai under ₹45,000” → an actual backend-computed estimate or budget shortfall, not a model price. Put relevant source links next to package/policy facts. For information absent from current evidence, abstain. Booking, payment and refund actions are not performed; /contact prepares a draft only.

## Visible results and recovery

| State | What the traveller sees and can do |
|---|---|
| Checking capability/identity | “Checking free AI…” without blocking demo Send; no provider call. A configured key is not confirmation of a successful reply. |
| Signed out or session expired | Continue with the first-party demo, offer “Sign in for free AI”; cancel pending AI, never auto-resend or expose another account’s data. |
| Signed in, declined or permission absent | “Demo” remains visible. Allow explicit opt-in. No remote AI call. |
| Live request | A short, truthful pending status plus Stop. First useful content is the measured response, not a spinner or filler. Preserve the draft while pending. |
| Valid live reply | Label only the validated live portion “Free AI · suggestions”, as plain text. Keep authoritative sources and “Demo estimate” separate. No model-controlled HTML, Markdown links, tool actions or prices. |
| No relevant evidence | “I can’t verify that from the demo catalogue.” Offer an appropriate local source or /contact. Never invent a citation. |
| Application quota | “Today’s free AI limit is reached. You can still use the demo.” Only show a reset time if the server supplies one. No automatic retry. |
| Upstream rate limit, unavailable configuration, timeout, rejected output | Keep any reliable local answer, explicitly mark AI unavailable or busy, and offer manual retry for transient errors only. No raw stack trace, fallback-as-live, paid routing or indefinite loader. |
| Input/privacy error | Retain draft for editing; show a linked inline reason before adding to the transcript. Sensitive text must not be saved, titled, submitted or spoken. Do not imply perfect detection. |
| Stop, disconnect or failed request | Mark interruption and offer Retry; re-use the pre-turn snapshot and same user bubble. Dedupe running requests, never automatically repeat upstream work. Switching/deleting a thread invalidates old completions. |

**Privacy and history.** Distinguish browser history from signed-in saved itineraries. Make it clear when a browser is shared. Separate sessions by identity; don’t import unknown past chats into a signed-in account. Preserve source labels and validated context on restore, but not permission, transient errors as facts, or active requests. Add no cross-account sync. Where storage is blocked, show “History is unavailable. Keep this tab open.” Deleting a local chat does not delete a saved itinerary.

## Accessibility, mobile and voice

- One accessible name for each form action. Enter sends; Shift+Enter inserts a line break. IME composition must never submit. Disable empty Send and duplicate actions. Escape stops an active request when no modal is open; close the topmost dialog otherwise. Return focus to the trigger on dismissal and preserve visible keyboard focus.
- Announce assistant turns once using a log and concise status region. No auto-scroll away from a user reading history. Keep “Jump to latest”, readable wrapping and a reduced-motion path. Anchor the latest question above a long reply; scroll tables locally. Do not animate text to fake streaming.
- Validate 320, 390, 768 and 1280 px widths, landscape and 200% zoom. On compact widths use a keyboard-accessible drawer, 44 px touch targets, at least 16 px input, visual viewport plus safe-area padding, and a composer that stays reachable with the keyboard open. Long status and consent copy must wrap without hiding Send.
- Default text only. Retain optional **Read reply aloud** and Stop via browser speech synthesis for completed replies. Respect device/browser voice availability; do not promise offline voices. No microphone, recording, dictation, background speaking, paid speech provider, calls or live voice. Cancel playback on new turn, chat switch, delete and unmount. Clarify truncation if limited to a summary. Voice overlay’s duplex targets are out of scope.
- Follow the kit's thread/run/composer separation; one owner of transcript, cancellation, retry and provenance. Do not mount a new runtime beside the old one. If streaming is enabled, release only validated user-visible content. Measure time to first useful response against the kit's <3s text target; disclose unmet or unmeasured performance. No voice turnaround claim.

## Verified baseline issues and release checks

At a0d00b8, app/planner/page.tsx and chat-store.ts sent up to eight messages via /api/ai/chat and discarded the source. app/api/ai/chat/route.ts always used demo-rules. TripReply.tsx mounted LiveTripIdeas.tsx outside this run, so live results were not part of Copy, Listen, saved history or follow-up context. lib/ai/chat-turn.ts returned Delhi as a one-turn ideaDestination, while the price engine defaults the origin to Delhi. Reusing a previous planner state could silently retain the wrong destination. Browser keys were device-global. The visual response was not proof of a live provider call.

Before release, verify the actual primary composer as guest and authenticated user. Exercise the exact screenshot sequence, a Delhi packing follow-up, origin correction, supported Goa quote, refusal, local source link, quota/timeout, Stop and manual Retry, deletion/switch mid-request, consent reset, history, keyboard and phone widths. For the signed-in successful path require a validated free reply in the transcript and a matching server outcome. Report mocked tests and actual live verification separately. Keep current site live if gates remain unresolved.
