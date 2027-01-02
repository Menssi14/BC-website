# Broch Custom — modular architecture

**Owner decision (2026-12-21): interconnected, independently replaceable, simple, and as close to zero recurring infrastructure costs as practical.** This is a standing instruction for future human developers and coding agents. Keep the business running without any AI provider. Prefer incremental, reversible changes to an unnecessary rewrite.

## What modular means here

Use one repository and one consistent app experience, not a collection of hosted microservices. A module owns its records, business rules, and small documented interfaces. Other modules call those interfaces rather than copying its business logic or directly changing its records. A shared UI component is not a new backend service. Start with ordinary JS modules and existing infrastructure; introduce new dependencies, paid infrastructure, or extra login steps only when they solve a real operational need.

- **Priorities:** correct records, simple employee workflow, speed, future integrations, low recurring costs, pragmatic privacy.
- **Manual first:** core orders, invoices, stock, customer contact lookup, normal payment and file workflows do not require an AI model or its quota. Some external services (e.g. Square) are necessarily required to perform their own operations; show their real availability and never fake success.
- **Disable, don't destroy:** removing an optional feature removes its UI entry point and stops the feature's own jobs. It must not delete business records, affect other modules, or leave imports that break startup. Retain data and document how to enable it again.
- **Replace adapters, not business rules:** use stable record IDs, shared validation, storage and provider adapters. Keep raw imported or submitted details separate from confirmed identity. No title-based customer guesses.
- **Efficiency and security together:** privileged storage, payment and messaging keys stay server-side. Use one remembered staff session for private operations where needed, not a password per feature or AI request. Keep authorization and validated commands at the boundaries; do not give an AI database credentials. No public release of secrets or private records. No needless security friction.

## Repository map / status

This map distinguishes what exists in the deployed code from the architectural direction. Files listed under "next boundary" are goals, not claimed to exist.

| Module | Current entry point or shared code | Owns / next boundary |
| --- | --- | --- |
| Orders | `orders.html`, shared intake `lib/order-intake.js`, `lib/pickup-order.js` | Own order IDs, stage transitions, drafts, order/trash history and photo references. Extract duplicated order persistence/transition logic incrementally. Do not advance on open; use explicit long-press action. |
| Quotes / storefront | `api/quote.js`, `api/pay.js`, `assets/store-library.js` | Accept public quotes and verified checkout orders through one constrained append interface; quote is not a confirmed customer or accepted production order. Optional employee alerts must never prevent intake. |
| Customers | Both app pages, `assets/customer-identity.js`, `assets/customer-history.js`, profile CSS, `assets/customer-profile-actions.js` | Own stable customer IDs, confirmed links, capture rules, timeline. Automatically capture only validated named, reachable records; skip unaccepted website quotes and incomplete identity; resolve conflicts explicitly. The two app pages still duplicate contact UI and journal code. The shared directory interaction module is loaded by the existing customer-history asset in both pages; it adapts only the directory heading and preserves the original option callbacks. |
| Invoices | `office.html` / shared legacy app logic | Own invoice entry, billing snapshots, stable internal IDs (target where not implemented), numbering and sync. Keep invoice creation independent of confirmed customer availability; shared ID links are optional. Extract common persistence and totals next. |
| Payments | `api/manual-payment.js`, `api/pay.js`, `api/payments.js`, Office UI | Own charge/status/idempotency and reconciled payment history. A provider response is not a successful charge unless the payment is confirmed; keep provider access behind its adapter. |
| Inventory and reference guides | Office UI, `assets/thread-colors.js` | Own garment variant IDs, stock counts, To Buy, receipt of purchases, thread codes. Keep purchases separate from receipt. Extract reusable inventory/purchase rules before adding more features. |
| Messaging | `api/send-text.js`, `api/notify.js` | Own validated recipient, per-channel request IDs, accepted/uncertain/delivered states. Keep customer messaging independent of optional employee alerts; no model required. |
| Storage | `api/minio-file.js`, `lib/nas-art.js`, `lib/storage-stats.js`, `lib/database-connection.js`, migrations | Synology/MinIO for heavy files, Supabase for structured business records, references instead of duplicate files. One controlled record repository interface is the target, not a direct database dependency in every feature. |
| Assistant | `lib/broch-ai.js`, `lib/ai/contract.js`, `lib/ai/providers/`, Office command bridge | Model transport is now physically independent. The shared versioned contract owns tools and runtime validation. Add a provider adapter without changing business records or UI. |
| Public site and shop | `index.html`, `store.html`, shared catalog/brand assets | Keep public tools and store presentation separate from private office features; no unrelated redesign during office work. |

Office now presents three direct workspaces with the bottom navigation **Orders / Customers / Shop / Sales**. Customers opens the existing directory; Shop opens Stock / To Buy; holding its bottom tab opens Calendar and the three reference guides; Sales opens Invoices / Payments. The three pages share a title-free search/add control bar. Hold the Sales bottom tab for Admin and the Customers bottom tab for customer options. Customer options also include direct text and email entry without a saved contact. The AI button travels with the active control bar. `assets/quick-message.js` supplies a separate manual composer: local drafts, exact Send review and durable request IDs use the existing messaging routes without creating customer cards. `assets/office-navigation.js` owns section navigation and retains each mounted view, its inputs and scroll position; the adapters at the end of `office.html` keep existing records and business operations in their current modules. Customer and invoice pickers still open as modal workflows when called from another section. Leaving for Orders respects unfinished-entry reviews and a payment in progress. Phase Two does not change the Orders page.

### Known coupling and limits

- The latest audited Orders and Office pages have approximately 7,500 lines each. They still contain duplicated browser UI and storage logic (including direct Supabase Storage calls); the app is **partially modular**, not fully refactored. The next useful extraction is shared record repositories, then shared customer/invoice UI, then inventory and production stage rules. Extract in independently testable pieces; do not rewrite both large pages from scratch.
- The private Orders/Invoices database tables and initial snapshot were prepared earlier. At the audited release, production intake was explicitly in legacy compatibility mode; the staff client repository cutover must be verified independently. Do not label the database migration complete, enable database mode, or retire the old writer without verified clients, current snapshot reconciliation and a controlled cutover. No destructive migration or data purge just to improve architecture.
- Core modules may share the same server function to stay within the existing Vercel plan. Keep business code in `lib/`; reuse API routes for related actions when appropriate rather than adding separate hosted services.

## Assistant provider interface

The HTTP route `/api/broch-ai` and exports `AI_PROVIDERS` and `WORKSPACE_CONTRACT` remain stable. See [AUTOMATION.md](../AUTOMATION.md).

- `lib/ai/contract.js` defines the Broch-owned conversation protocol (`broch-content-v1`), system instructions, normalized JSON Schema tool declarations, action allowlist and validation.
- `lib/ai/providers/index.js` registers providers and selects one using server environment configuration.
- A provider exports `configured(): boolean` (a local configuration check, no model request) and `generate({messages, system, tools})` (returns `{content, model, usage}` in the existing conversation envelope). `tools` are provider-neutral JSON Schema. Error handling uses `ProviderError` where appropriate. Return safe error messages; do not leak provider tokens or payloads.
- `lib/ai/providers/gemini.js` performs Google's HTTP transport and schema translation. Gemini remains the only implemented production provider. No current costs or account changes were authorized.
- To add a future locally hosted LLM (Synology if suitable, or another computer), add a new adapter, keep its URL/authentication fixed in server-side deployment configuration, and test with mock transport. The Vercel backend must have an intentionally configured authenticated network path to that host; do not expose a LAN address or unauthenticated inference endpoint to the public. Verify model-specific tool calling, resource capacity and timeouts. Never use a model-supplied URL or forward all business records automatically.
- Select a tested provider deliberately via `BROCH_AI_PROVIDER`. `BROCH_AI_ENABLED=false` disables model calls. No silent failover to a different paid service or data destination. If quota, provider or network fails, manual work stays available; user may retry their draft later.
- Keep business actions in app-owned validators, not provider-specific prompts. AI proposes actions; reviewed writes use the same commands and records as manual tools. Only trusted server operations may change external systems. Provider switching does not change tool IDs, business records, payment methods or customer identity.

## Changes and verification checklist

Before a release:
1. Read this file, AGENTS.md, relevant module contracts and latest GitHub main. Verify the actual live branch; local drafts can be behind or ahead. Record the changed module and its consumer dependencies. Never republish an unrelated dirty worktree.
2. Use the existing shared interface first; extract duplicated code when it makes the specific improvement safer. Keep existing exports, routes, customer IDs and record schemas or introduce a tested compatibility path. Make small diffs, do not add paid services without owner approval.
3. Test ordinary operations with AI disabled, no key, simulated quota/network failure, and an alternative mocked provider where relevant. Test persistence with failed reads, duplicate/retry and conflicts. Use fictional contacts, mocked transactions and no live messages, charges, or production record deletion during tests.
4. Run `npm run test:workspace` and relevant module regression tests. Run `npm run test:qr` for changes to QR/brand surfaces after installing dependencies. Update mobile/desktop visual checks when UI changes. If a test is stale, repair the assertion/harness while retaining functional coverage; do not suppress failures.
5. Record what actually passed versus what was not tested, verify deployment separately from a push, and keep a straightforward rollback. If production status is not verified, say so. Preserve approved branding and phone-like interface.

The goal is not to make the most complex system. It is to let Broch Custom start small, add/remove capabilities over time, and keep the business running when a particular service changes.

### Order edit log (order-owned, read-only)

Both Orders and Office's shared merge-and-save path compare the normalized, freshly downloaded order against the actual merged record that will be uploaded. `assets/order-audit.js` stores an append-only list of saved observations in each order's `editLog`: save time, app surface, changed fields with old/new values, and grouped item counts. It records only successfully saved snapshots, not unsaved keystrokes, and does not reconstruct earlier edits. Photo contents/keys and phone/email values are not included. Staff identity is not available from the shared app session. Existing last-write-wins synchronization and client clocks still apply; this is not a tamper-proof audit service. Refresh older open app sessions after deployment.

The log lives only in the order JSON; it is carried through normal merges and recoverable Trash, but permanent deletion/expiration removes it with the order. Do not duplicate it in the permanent ordinary completed-order history, manual workspace backup exports, local drafts, pending AI order data, or any separate archive. The existing business milestone history and lifecycle tombstones remain unchanged. The read-only Orders > Trash > Order History > Edit log tab and assistant tool read current orders from storage and reject permanent deletions; no new infrastructure or extra AI request is needed for recording.
