// Builds a CSV export of a list of streams (the dashboard's "Export CSV"
// button — see app/page.tsx). Kept free of the DOM so it can be unit tested
// headlessly; lib/csv-download.ts turns the string this produces into an
// actual file download.
//
// Amounts go through formatAmount (BigInt-based, see lib/format.ts), never
// Number()/parseFloat, so a balance beyond Number.MAX_SAFE_INTEGER is never
// silently truncated into a float. Times go through the same exact-UTC
// formatter used everywhere else in the app (lib/timezone.ts's
// formatUtcFromUnixSeconds) rather than a locale-dependent Date string, so a
// row opened in any spreadsheet, in any timezone, reads the same instant.

import type { AddressLabels } from "@/lib/address-labels";
import { formatAmount } from "@/lib/format";
import { formatUtcFromUnixSeconds, isBeyondDateRange } from "@/lib/timezone";
import { getCachedTokenDecimals } from "@/lib/token-decimals";
import { getCachedTokenMetadata, KNOWN_TOKEN_METADATA } from "@/lib/token-metadata";
import type { StreamEvent, StreamView } from "@/types/stream";

const CSV_COLUMNS = [
  "Stream ID",
  "Status",
  "Sender",
  "Recipient",
  "Token",
  "Total Amount",
  "Vested",
  "Withdrawn",
  "Withdrawable",
  "Locked",
  "Start Time (UTC)",
  "End Time (UTC)",
  "Cliff Time (UTC)",
  "Decimals",
  "Token Symbol",
] as const;

/**
 * Escapes one CSV field per RFC 4180: a value containing a comma, a double
 * quote, or a line break (`\n` or `\r`) is wrapped in double quotes, with
 * every double quote inside it doubled first. A value with none of those is
 * returned unchanged, so most fields in practice (ids, addresses, amounts)
 * pass straight through.
 *
 * @example
 * escapeCsvField("GABC...") // → "GABC..." (unchanged)
 * escapeCsvField("1,000")   // → "\"1,000\""
 * escapeCsvField('5" pipe') // → "\"5\"\" pipe\""
 */
export function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

// A time no Date can hold is written as its raw seconds, so no data is lost.
function csvTime(unixSeconds: string): string {
  return isBeyondDateRange(unixSeconds) ? unixSeconds : formatUtcFromUnixSeconds(unixSeconds);
}

// The symbol when it is known (cached or built in), otherwise an empty cell.
function tokenSymbol(token: string): string {
  const address = token.trim();
  return (getCachedTokenMetadata(address) ?? KNOWN_TOKEN_METADATA[address])?.symbol ?? "";
}

function streamRow(stream: StreamView): string[] {
  // falls back to 7 until the token's decimals have been read
  const decimals = getCachedTokenDecimals(stream.token) ?? 7;
  return [
    stream.id,
    stream.status,
    stream.sender,
    stream.recipient,
    stream.token,
    formatAmount(stream.totalAmount, decimals),
    formatAmount(stream.vested, decimals),
    formatAmount(stream.withdrawn, decimals),
    formatAmount(stream.withdrawable, decimals),
    formatAmount(stream.locked, decimals),
    csvTime(stream.startTime),
    csvTime(stream.endTime),
    csvTime(stream.cliffTime),
    String(decimals),
    tokenSymbol(stream.token),
  ];
}

/**
 * Builds a complete CSV document for the given streams: a header row, then
 * one row per stream in the order given — the caller decides that order
 * (e.g. whichever streams are currently visible, already filtered). Lines
 * are joined with CRLF per RFC 4180, including a trailing CRLF after the
 * last row.
 */
export function streamsToCsv(streams: StreamView[], labels?: AddressLabels): string {
  const rows = [
    [
      ...CSV_COLUMNS,
      ...(labels ? ["Sender Label", "Recipient Label"] : []),
      "Reference",
      "Created At (UTC)",
    ],
    ...streams.map((s) => [
      ...streamRow(s),
      ...(labels ? [labels[s.sender] ?? "", labels[s.recipient] ?? ""] : []),
      s.reference ?? "",
      s.chainCreatedAt != null ? csvTime(s.chainCreatedAt) : "",
    ]),
  ];
  return rows.map((row) => row.map(escapeCsvField).join(",")).join("\r\n") + "\r\n";
}

const EVENT_CSV_COLUMNS = [
  "Event ID",
  "Kind",
  "Stream ID",
  "Ledger",
  "Time (UTC)",
  "Transaction Hash",
  "Token",
  "Amount",
  "Recipient Amount",
  "Sender Refund",
  "Destination",
  "Running Withdrawn Total",
] as const;

function eventRow(
  event: StreamEvent,
  streamToken: string,
  decimals: number,
  runningWithdrawnTotal: string = "",
): string[] {
  const exact = (raw?: string | null) => (raw != null ? formatAmount(raw, decimals) : "");
  return [
    event.eventId,
    event.kind,
    event.streamId,
    String(event.ledger),
    event.closedAt != null ? csvTime(event.closedAt) : "",
    event.txHash,
    event.token ?? streamToken,
    // A created event carries totalAmount, a withdrawn event carries amount.
    // A top-up carries both; its amount is what was added.
    exact(event.kind === "topped_up" ? event.amount : (event.totalAmount ?? event.amount)),
    exact(event.recipientAmount),
    exact(event.senderRefund),
    event.destination ?? "",
    runningWithdrawnTotal,
  ];
}

/**
 * Builds a CSV document for a stream's event history, in the order given. Amounts
 * go through formatAmount with the token's decimals (BigInt math, never a float).
 * Same RFC 4180 escaping and CRLF line endings as streamsToCsv.
 */
export function eventsToCsv(
  events: StreamEvent[],
  streamToken: string,
  decimals: number = 7,
): string {
  let cumulative = 0n;
  const rows = [
    [...EVENT_CSV_COLUMNS],
    ...events.map((e) => {
      let running = "";
      if (e.kind === "withdrawn" && e.amount != null) {
        cumulative += BigInt(e.amount);
        running = formatAmount(cumulative.toString(), decimals);
      }
      return eventRow(e, streamToken, decimals, running);
    }),
  ];
  return rows.map((row) => row.map(escapeCsvField).join(",")).join("\r\n") + "\r\n";
}
