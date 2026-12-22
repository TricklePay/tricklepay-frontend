# Event history CSV export

The **Export CSV** button in the Event history section of a stream page downloads the loaded events as `stream-<id>-events.csv`. It is built by `eventsToCsv` in `lib/csv.ts`. Rows keep the order shown on the page. Fields follow RFC 4180 quoting and lines end with CRLF.

## Columns

| Column | Content | Unit or format |
| --- | --- | --- |
| Event ID | the RPC event id | `<TOID>-<index>`, used as the ordering key |
| Kind | `created`, `withdrawn` or `cancelled` | text |
| Stream ID | the stream the event belongs to | decimal id |
| Ledger | the ledger that holds the event | ledger sequence number |
| Time (UTC) | the ledger close time | `YYYY-MM-DD HH:MM UTC` |
| Transaction Hash | the transaction that emitted the event | hex hash |
| Token | the token contract id | contract id, `C...` |
| Amount | the total amount for `created`, the withdrawn amount for `withdrawn` | token units |
| Recipient Amount | what the recipient received on a cancel | token units |
| Sender Refund | what went back to the sender on a cancel | token units |

Amounts are converted from base units with the token's decimals, using BigInt math (never a float). Trailing zeros are trimmed, so `1000000000` with 7 decimals is `100`. When the decimals are not yet known the export uses 7.

## Empty cells

An empty cell means the event kind has no such field. Only a missing close time or an absent value leaves a cell empty. The Token cell is never empty: it falls back to the stream's token.

| Kind | Filled | Empty |
| --- | --- | --- |
| `created` | Amount (the total locked) | Recipient Amount, Sender Refund |
| `withdrawn` | Amount (the withdrawn part) | Recipient Amount, Sender Refund |
| `cancelled` | Recipient Amount, Sender Refund | Amount |

Time (UTC) is empty for any event whose ledger close time is not known.

## Example rows

Illustrative values, with 7 decimals and abbreviated hashes.

```csv
Event ID,Kind,Stream ID,Ledger,Time (UTC),Transaction Hash,Token,Amount,Recipient Amount,Sender Refund
0007725097984000-0000000001,created,12,1798632,2026-12-01 09:00 UTC,a1b2...e9,CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM,100,,
0007730000000000-0000000001,withdrawn,12,1799100,2026-12-03 14:30 UTC,c3d4...f0,CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM,25,,
0007740000000000-0000000001,cancelled,12,1800000,2026-12-10 08:15 UTC,e5f6...a1,CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM,,40,35.5
```

The amounts follow the vesting rules: the recipient keeps what had vested when the stream was cancelled and the sender gets the rest back.
