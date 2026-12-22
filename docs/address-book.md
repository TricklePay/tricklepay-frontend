# Address book

An address label is a name you give to a Stellar address, such as "Payroll". It is shown beside the address so streams are easier to recognise.

## Add, edit and remove a label

On a stream page, the **From** and **To** addresses have label controls beside them:

1. Select **Add label**, type a name and select **Save** (or press Enter).
2. Select **Edit label** to change it, then **Save**. **Cancel** keeps the old label.
3. Select **Remove label** to delete it. Saving an empty label removes it too.

## Where labels show

The label appears beside the shortened address on the stream page, in the stream cards and in the table. The full address stays in the tooltip. The add, edit and remove controls are only on the stream page.

## The 40 character limit

A label can be at most 40 characters (`MAX_LABEL_LENGTH` in `lib/address-labels.ts`). The input stops at 40, spaces at either end are trimmed, and anything longer in storage is cut to 40 when it is read.

## Privacy

- Labels are stored only in this browser's `localStorage`, under `tricklepay-address-labels`.
- They are never sent to the backend, the RPC endpoint or any third party.
- They are not synced, so another browser, device or profile starts with no labels. Anyone using the same browser profile can see them.

## What clears labels

- **Remove label** on the stream page, or saving an empty label.
- Clearing this site's data in the browser.
- Running `localStorage.removeItem("tricklepay-address-labels")` in the devtools console.

See [persisted-client-state.md](persisted-client-state.md#5-address-labels) for every key the app stores and how to clear each one.
