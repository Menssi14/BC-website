# Customer identity and history

Customer profile → History is an optional chronological view. No Office launcher
or messaging app is added. Orders can remain unassigned, including orders without
a real customer name, phone or email. Their milestones still exist independently.

## Confirmed relationships

`assets/customer-identity.js` is the shared identity rule for Orders and Office.
A raw `customerId`, copied customer profile, order title, invoice billing snapshot,
phone match or name match is never proof of ownership. Automatic order matching
and invoice-to-contact imports/enrichment are disabled. Existing contacts are kept;
old associations are quarantined until reviewed, not silently reapproved.

Relationships use the existing customer v2 link envelope. A new staff selection
writes `identityVersion:1`, `confirmed:true`, `method:staff`; its immutable event ID
is the confirmation ID. Explicit unlink writes an empty customer ID. Normal
customer resolvers, customer counts, invoice lists, History, and Assistant reads
all use these confirmed relationships. Legacy IDs remain available for review but
are excluded from ownership queries. Phone and email belong to the contact card;
neither requires the other. Ambiguous contact ownership cannot assign a record.
This is staff confirmation, not SMS/email ownership verification or OTP validation.

Choosing an existing customer or creating one through the regular picker confirms
the assignment. For mismatched supplied name/phone/email or identifiers belonging
to another customer, an app-native dialog shows original and selected details.
Cancel leaves the record unchanged. The original order details are captured in
`customerInput` before compatibility contact fields are filled from the selected
card. Subsequent assignment changes do not overwrite that original input. Order
or invoice saves never add another person's numbers or email to the contact.
The Assistant uses its existing explicit reviewed Save for relationships; it can
also create an unassigned order without inventing a contact. Staff notification
identities remain separate.

## Independent record history v2

Both apps use `assets/customer-history.js`. Each immutable JSON event lives in the
existing `_customers/events-v2` directory with envelope
`{v:2,eid,customerId:'',at,patch:{history}}`. `history.v` is **2** and its customerId
is also empty: the event records an order/invoice fact, not guessed ownership.
Customer attribution is resolved at read time using only a confirmed relationship.
Thus reassignment, unlinking and customer merges use the same authoritative link.
Previously captured history v1 is excluded from history reads and comparisons.
It is not converted into confirmed customer data.

History contains only kind, stable record ID, title, source revision, creation
stamp when available, short summary and relevant status flags or integer invoice
amounts in cents. No photo IDs/URLs, blobs, artwork, notes, line items, contact data,
or message bodies are copied. Invoice paid amounts are bookkeeping, not verified
charges. Source revision and observation time are distinct. First observations say
“on file”; past transitions are not reconstructed. Routine editing and photo
changes do not create milestones.

Capture runs while Orders or Office is open, independently of customer-profile
visibility. Stage changes, quote conversion, trash/restore/cleanup, invoice total,
paid amount and invoice deletion become milestones. Old Trash text-history retains
its existing behavior; this feature does not migrate or rewrite old archives.

IDs use SHA-256 of version, record kind/ID, revision and significant state, without
customer identity. Duplicate observations share one immutable ID. Uploads use
`upsert:false`; 409 requires validated readback. Pending events survive offline
reloads. Permanent order cleanup waits for summary acknowledgement; history failure
otherwise does not block entry. Customer identity and link events never expire.

## Retention

Photos come exclusively from the original order, at its latest displayed milestone.
They disappear when that order is permanently removed or reaches 10 days in Trash,
even if network cleanup is pending. History does not preserve another reference or
copy. Existing order/NAS cleanup handles physical file deletion.

Single-purpose message-status events (`patch.activity`) expire after 90 days. Reads
hide expired entries; the next successful app sync removes them from cloud/local
customer caches. This is app-driven cleanup, not a server cron. Mixed-purpose,
identity, link, order and invoice events are excluded. Failed cleanup retries and
does not block customer writes. Other devices remove expired caches at next sync.

## Integrations

The provider-neutral Assistant contract supports read-only
`get_customer_history({customerId,limit?,before?})`: confirmed-customer milestones,
newest first, up to 100/page; `next` is the cursor for `before`. `get_record customers`
includes 20 recent milestones. `get_record orders` includes independent order
history even when unassigned. Reads normalize data and never expose a legacy ID as
a confirmed owner. Future integrations can consume these versioned records through
an appropriately authorized adapter. This is the Office bridge, not a new public
API. No AI credits are needed for capture/storage/viewing, and no history write
powers are given to AI.

No inbound SMS/email conversation sync or unattended backend triggers are implied.
Server-created orders are first observed when an app reads them. Existing source
orders, invoices, billing snapshots and files keep their respective storage roles.

## Validation

Run `node tests/customer-identity.cjs`, `node tests/customer-history.cjs`,
`node tests/ai-contract.cjs` and `node tests/employee-notifications.cjs`.
Identity tests reproduce a quote with a matching phone but a different person's
name, legacy links, conflicting phone/email, cancelled and confirmed reassignment,
original input retention, unassigned history, invoice non-import, and offline
rebuild. Storage/messaging are mocked. No live customer records are changed by tests.
Check customer profiles, an unassigned order, and phone/desktop layouts live.
