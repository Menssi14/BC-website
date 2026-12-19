# Thread colors

Office → Color Codes → Thread keeps the shop's Madeira Polyneon reference beside the existing print-color guide. The entry from Orders remains the Office button in the bottom bar.

Each saved color has a four-digit string code, optional name, shop notes, optional preview HEX, an `always keep in stock` flag, and an optional stock status (`untracked`, `in_stock`, or `reorder`). The flag expresses a stocking preference, not an assertion that a cone is on the shelf. No customer/contact fields or automatic order/customer links are added. No manufacturer names or color previews are guessed from a number.

Numbers preserve leading zeros. The stable ID is `madeira-polyneon-<four digits>`, so creating the same number twice cannot add a second entry. Change the details of an existing record instead. Archiving is recoverable through Archived colors.

The manual guide works without AI. Local storage key: `bc-thread-colors-v1`. Cloud edits are immutable JSON events under `_office/thread-colors-v1/events/` in the existing files bucket. Per-field event folding preserves concurrent edits to different fields. Pending events survive reloads; failed/uncertain sends retry under the same event ID and do not silently report cloud success. The print-color file and schema are untouched.

Assistant reads use `search_records` and `get_record` with `entity=threads`. Searches include numbers, names, brand/line, and all shop notes; `keepStockOnly` selects staple colors and `lowStockOnly` selects `reorder`. Overview reports saved thread and reorder counts. The provider-neutral action contract adds `create_thread_color`, `update_thread_color`, and `archive_thread_color`. All Assistant changes use the existing in-app Save/Cancel review, require a fresh cloud read, and reject a record changed since review. Stock status, color names, HEX values and business usage must come from the user or saved records.

Run `node tests/thread-colors.cjs` and `node tests/ai-contract.cjs`. Tests use simulated cloud storage and a mock AI provider; they do not create production records, send messages, or consume provider credits.
