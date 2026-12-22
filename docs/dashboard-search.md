# Dashboard search

The search box above the dashboard lists has the placeholder **Search by stream ID, token, or address…**. This document describes what that placeholder covers. The matching is in `matchesStreamQuery` in `lib/stream-search.ts`, and the box is in `app/page.tsx`.

## What a query matches

A stream matches when **any** of these is true:

| Part of the stream | How it matches | Example |
| --- | --- | --- |
| Stream id | The id **starts with** the query. A leading `#` is ignored. | `12` or `#12` matches streams 12, 120 and 1234, but not 112. |
| Sender address | The address **contains** the query. | `GABC` or a fragment from the middle. |
| Recipient address | The address **contains** the query. | `7XYZ` |
| Token contract address | The contract id **contains** the query. | `CAAAA` |
| Token symbol | The symbol contains the query, for tokens whose symbol is known or already read. | `usdc` |
| Address label | The label you gave the sender or recipient in the address book contains the query. | `landlord`. See [address-book.md](address-book.md). |

Rules that apply to all of them:

- The match is case-insensitive.
- Leading and trailing spaces are ignored. An empty query shows every stream.
- The query is checked as typed, with no wildcards or operators. Spaces inside the query are part of it.
- A token with no known symbol can still be found by its contract id.

## What search applies to

Search narrows only the rows **already loaded** in each list. It does not ask the backend for other pages, so a stream on a page you have not loaded cannot match until you choose **Load more**. It applies to both the Incoming and Outgoing lists.

It combines with the other controls: a row must pass the status filter, the token filter and the search, and the matches are then sorted. The search text is not in the URL and is cleared on reload; see [dashboard-url-parameters.md](dashboard-url-parameters.md).

Typing is debounced by 200 ms before the lists are filtered. A polite status message announces the result for screen readers ("3 streams matches your search." or "No streams match your search."), and an empty list says `No streams match "<query>".` The **Clear** button next to the box empties the query.

The visible, searched rows are also what **Export CSV** writes; see [dashboard-csv-export.md](dashboard-csv-export.md).
