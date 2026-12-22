# Dashboard CSV export

The **Export CSV** button next to each dashboard list (Incoming, Outgoing) downloads that list as a CSV file. The file is built in the browser by `streamsToCsv` in `lib/csv.ts`, with no server call. For the event history export on a stream page, see [event-history-csv.md](event-history-csv.md).

## Columns

| Column | Content | Unit or format |
| --- | --- | --- |
| Stream ID | the stream id | decimal id |
| Status | `pending`, `streaming`, `completed` or `cancelled` | text |
| Sender | the sender account | Stellar address, `G...` |
| Recipient | the recipient account | Stellar address, `G...` |
| Token | the token contract | contract id, `C...` |
| Total Amount | the amount locked in the stream | token units |
| Vested | the amount vested so far | token units |
| Withdrawn | the amount already withdrawn | token units |
| Withdrawable | the amount that can be withdrawn now | token units |
| Locked | the amount not yet vested | token units |
| Start Time (UTC) | when the stream starts | `YYYY-MM-DD HH:MM UTC` |
| End Time (UTC) | when the stream ends | `YYYY-MM-DD HH:MM UTC` |
| Cliff Time (UTC) | the earliest withdrawal time | `YYYY-MM-DD HH:MM UTC` |
| Decimals | the decimals used to convert the amounts | whole number |

## Units

Amounts are converted from the contract's base units into token units with the token's decimals, using BigInt math and never a float. The result is truncated, not rounded, and trailing zeros are trimmed: `10000000` with 7 decimals is `1`, and `1234567` is `0.1234567`. The Decimals column shows the value used for that row. The button stays disabled, with the note "Export unavailable until token decimals are read", until the decimals of every exported token have been read, so a file never carries a guessed value.

Times are shown in UTC to the minute, so a file reads the same in any timezone. A time too far in the future for a date to hold is written as its raw Unix seconds.

## Encoding and line endings

- UTF-8 with a byte order mark (`EF BB BF`) at the start, so Excel opens the file as UTF-8. Some tools show the mark as a stray character in the first header.
- Lines end with CRLF (`\r\n`), including the last row.
- Fields follow RFC 4180: a value with a comma, a double quote or a line break is wrapped in double quotes, with inner quotes doubled.
- The first line is the header row. The file name is `tricklepay-incoming-streams.csv` or `tricklepay-outgoing-streams.csv`.

## What the file contains

The export holds the rows currently visible in that list, in the order shown:

- The status filter, the token filter and the search text all apply. With the **Streaming** filter on, only streaming rows are exported.
- The sort order applies.
- Only rows already loaded are exported. Rows on pages that were never loaded are left out, so choose **Load more** first to include them.
- The button is disabled when no rows are visible, so an empty file is never produced.

See [dashboard-url-parameters.md](dashboard-url-parameters.md) and [dashboard-search.md](dashboard-search.md) for the filters and the search.
