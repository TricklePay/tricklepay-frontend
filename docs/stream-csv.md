# Stream list CSV export

The **Export CSV** button next to a dashboard list downloads the visible streams as a CSV. It is built by `streamsToCsv` in `lib/csv.ts`. Rows keep the order shown on the page. Fields follow RFC 4180 quoting and lines end with CRLF.

## Column order

New columns are only ever added at the end, so existing columns never move.

| # | Column | Content |
| --- | --- | --- |
| 1 | Stream ID | decimal id |
| 2 | Status | stream status |
| 3 | Sender | sender address |
| 4 | Recipient | recipient address |
| 5 | Token | token contract id, `C...` |
| 6 | Total Amount | token units |
| 7 | Vested | token units |
| 8 | Withdrawn | token units |
| 9 | Withdrawable | token units |
| 10 | Locked | token units |
| 11 | Start Time (UTC) | `YYYY-MM-DD HH:MM UTC` |
| 12 | End Time (UTC) | `YYYY-MM-DD HH:MM UTC` |
| 13 | Cliff Time (UTC) | `YYYY-MM-DD HH:MM UTC` |
| 14 | Decimals | decimals used to convert the amounts |
| 15 | Token Symbol | the token symbol, for example `XLM` |

## Token Symbol

The symbol comes from the token metadata the app has already loaded, or from the built-in list of known tokens. It is empty when the symbol is not known, and the export never waits for a lookup.
