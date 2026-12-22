import { describe, expect, it } from "vitest";

import { eventsToCsv } from "@/lib/csv";
import { formatAmount } from "@/lib/format";
import { formatUtcFromUnixSeconds } from "@/lib/timezone";
import type { StreamEvent } from "@/types/stream";

const STREAM_TOKEN = "CSTREAMTOKEN";
const HEADER =
  "Event ID,Kind,Stream ID,Ledger,Time (UTC),Transaction Hash,Token,Amount,Recipient Amount,Sender Refund";

function event(overrides: Partial<StreamEvent>): StreamEvent {
  return {
    eventId: "e1",
    kind: "created",
    streamId: "1",
    ledger: 100,
    txHash: "h1",
    closedAt: "1700000000",
    ...overrides,
  } as StreamEvent;
}

function rows(csv: string): string[][] {
  return csv
    .split("\r\n")
    .filter(Boolean)
    .map((line) => line.split(","));
}

describe("eventsToCsv", () => {
  it("writes the header and one row per event kind with the right amount fields", () => {
    const csv = eventsToCsv(
      [
        event({ kind: "created", eventId: "c", token: "CTOK", totalAmount: "1000000000" }),
        event({ kind: "withdrawn", eventId: "w", amount: "250000000" }),
        event({
          kind: "cancelled",
          eventId: "x",
          recipientAmount: "250000000",
          senderRefund: "500000000",
        }),
      ],
      STREAM_TOKEN,
    );
    const [header, created, withdrawn, cancelled] = rows(csv);

    expect(header.join(",")).toBe(HEADER);
    // Columns after the time: hash, token, amount, recipient amount, sender refund.
    expect(created.slice(0, 4)).toEqual(["c", "created", "1", "100"]);
    expect(created.slice(-3)).toEqual([formatAmount("1000000000", 7), "", ""]);
    expect(withdrawn.slice(-3)).toEqual([formatAmount("250000000", 7), "", ""]);
    expect(cancelled.slice(-3)).toEqual(["", formatAmount("250000000", 7), formatAmount("500000000", 7)]);
  });

  it("leaves the time empty when the event has no close time", () => {
    const withTime = rows(eventsToCsv([event({})], STREAM_TOKEN))[1];
    const without = rows(eventsToCsv([event({ closedAt: undefined })], STREAM_TOKEN))[1];

    expect(withTime[4]).toBe(formatUtcFromUnixSeconds("1700000000"));
    expect(without[4]).toBe("");
  });

  it("falls back to the stream token and honours a 6 decimal token", () => {
    const [, own] = rows(eventsToCsv([event({ token: "COWN", totalAmount: "1000000" })], STREAM_TOKEN, 6));
    const [, fallback] = rows(eventsToCsv([event({ totalAmount: "1000000" })], STREAM_TOKEN, 6));

    expect(own.at(-4)).toBe("COWN");
    expect(fallback.at(-4)).toBe(STREAM_TOKEN);
    expect(fallback.at(-3)).toBe(formatAmount("1000000", 6));
    expect(fallback.at(-3)).not.toBe(formatAmount("1000000", 7));
  });

  it("escapes fields and uses CRLF line endings with a trailing CRLF", () => {
    const csv = eventsToCsv([event({})], 'T,"X"');

    expect(csv).toContain('"T,""X"""');
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csv.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(csv.split("\r\n")).toHaveLength(3);
  });
});
