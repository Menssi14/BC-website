# Broch hybrid workspace

Orders, customers, invoices, inventory and purchasing remain normal app records. AI is optional; it proposes actions through app-owned validators. Turning AI off, losing quota, or changing providers must not disable manual tools or move business data into a model conversation.

## Runtime and provider boundary

`lib/broch-ai.js` exports `WORKSPACE_CONTRACT` version 1 (`broch-content-v1`) and `AI_PROVIDERS`. The canonical conversation envelope has user/model roles and text, functionCall and functionResponse parts. Provider-specific metadata such as Gemini thought signatures is retained. Each new provider adapter translates its API into that envelope and uses the same server-owned tools. Unknown tools, unsupported roles and incompatible contract versions are rejected.

Gemini is the only production provider implemented. Set GEMINI_API_KEY in Vercel; GEMINI_MODEL is optional. BROCH_AI_PROVIDER defaults to gemini. A different provider requires a tested server adapter before selecting it. BROCH_AI_ENABLED=false disables model calls while retaining manual tools. Connection and capability checks never call a model.

The separate shop AI password was removed at the owner's request. This is a public, same-origin AI endpoint with request-size and per-IP rate limits; these limits do not guarantee a spending cap. Keep Gemini credentials on the server. Do not expose keys in HTML. A future unattended agent or private-data server API needs its own appropriate identity and scoped authorization.

`/api/broch-ai` is rewritten to the existing health function, which imports the server module. Normal health checks remain unchanged. Keep at most 12 API functions for the current Vercel plan.

## App command boundary

The Office closure's `baWorkspace` owns read, prepare and requestChange. All mutation tools pass through prepare, fresh-record checks, an exact before/after review and existing storage operations. Read tools return actual record IDs. No arbitrary JavaScript or model-authored database queries are executed.

Current automatic AI actions are empty. A future provider can reuse the commands; unattended execution is deliberately not enabled. To add it later, implement an explicit per-action permission policy, server-side record authorization, durable idempotency/audit and conflict checks. Do not bypass the current review flow or give a provider direct database credentials.

## Hybrid customer identity

Real customer identity stays separate from disposable order titles. Title inputs no longer write custName. Order matching uses saved phone/email and customerProfile, never a legacy custName or job title. One exact matching customer can be linked without AI. Deliberately unlinked records and deleted customer contact details are excluded.

Validated invoice customer fields still supply reachable contacts. Job-like names, missing identity and phone/email conflicts enter Customers → Review contact details. Users can choose an existing customer, create a contact with the original phone/email, or ask the assistant. AI reads candidates through get_contact_candidates and proposes link_customer_record. Conflicting existing contact ownership is blocked. Customer links do not rewrite billing snapshots. No name-only merges occur.

## Availability and recovery

Assistant requests are kept locally under bc-assistant-draft-v1. Restoring a draft never submits it or replays writes. Interrupted requests tell users to check previously completed changes. Quota/network failures offer manual tools; automatic retries are paused. AI on/off affects only AI. The regular app does not require an AI key or an AI response.

## Customer messages

send_text and send_email require a saved customer, a saved recipient and an exact in-app Send review. Multiple phone/email choices require selection. No model call itself sends a message. Existing /api/send-text and /api/notify routes do the actual send, so manual messaging works independently of AI.

SMS uses its existing stable request ID and gateway deduplication. Reviewed email requests pass requestId; notify atomically claims it in _office/message-sends-v1/email before SMTP. A replay cannot send twice. An uncertain send is retained and blocks automatic retry. Gateway acceptance is not proof of delivery. Client message attempts are retained in bc-assistant-messages-v1, and confirmed sends record customer activity.

Text and email tests use mock transports. Do not send live test messages to customer records.

## Employee notifications

Staff remain in `_office/employees-v1`, separate from Customers. Employee sync returns a fresh-read result without requiring the Admin UI to be opened. `search_records` and `get_record` support `employees`, including the master notification switch and quote channel preferences.

`notify_employees` takes 1–50 explicit employee IDs, a text/email channel, a message, and an email subject when applicable. It shows the exact named recipients and message in one Send review. Master opt-outs always block sends; quote notifications also honor the selected quote channel. Missing contacts, duplicate destinations and stale employee details block the proposal. The assistant has no tool to change staff notification preferences.

Each recipient gets a unique request ID through the existing messaging routes. Group results retain individual accepted/failed/uncertain outcomes; partial success never retries the whole group. Employee sends do not create customers or write customer message activity. The local message journal records employee IDs, and Admin shows recent assistant notification results. Gateway acceptance does not confirm delivery. Admin → Employees → Notify employees provides the same composer and validated Send flow without a model call, with locally saved drafts. These are on-demand reviewed notifications. Existing automatic new-quote alerts are unchanged; this action does not register new background triggers.

## Existing persistence

Keep existing IDs and schemas: _orders/orders.json and its lifecycle journal; _customers/events-v2; _invoices/invoices.json; _office/inventory-events-v2; _office/need-to-buy.json. Permanent deletion, charges, quote acceptance and stock deduction remain outside the assistant's automatic powers.
