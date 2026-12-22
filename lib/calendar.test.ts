import { describe, expect, it } from "vitest";

import { streamToIcs } from "@/lib/calendar";
import type { StreamView } from "@/types/stream";

// 2024-01-01T00:00:00Z
const NOW = new Date(Date.UTC(2024, 0, 1, 0, 0, 0));
const START = "1704067200"; // 2024-01-01T00:00:00Z
const CLIFF = "1704153600"; // 2024-01-02T00:00:00Z
const END = "1706745600"; // 2024-02-01T00:00:00Z

function stream(overrides: Partial<StreamView> = {}): StreamView {
  return {
    id: "42",
    sender: "GSENDER",
    recipient: "GWALLET",
    token: "CTOKEN",
    totalAmount: "1000",
    withdrawn: "0",
    vested: "0",
    withdrawable: "0",
    locked: "1000",
    startTime: START,
    cliffTime: CLIFF,
    endTime: END,
    cancelled: false,
    status: "streaming",
    progress: 0,
    ...overrides,
  };
}

/** Unfolds RFC 5545 folded lines. */
function unfold(ics: string): string {
  return ics.replace(/\r\n /g, "");
}

describe("streamToIcs", () => {
  it("has a cliff and an end event when the stream has a cliff", () => {
    const ics = streamToIcs(stream(), NOW);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:tricklepay-stream-42-cliff@tricklepay");
    expect(ics).toContain("UID:tricklepay-stream-42-end@tricklepay");
  });

  it("has only an end event when the cliff equals the start", () => {
    const ics = streamToIcs(stream({ cliffTime: START }), NOW);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).not.toContain("-cliff@");
  });

  it("writes DTSTAMP and DTSTART in UTC from a fixed now", () => {
    const ics = streamToIcs(stream(), NOW);
    expect(ics).toContain("DTSTAMP:20240101T000000Z");
    expect(ics).toContain("DTSTART:20240102T000000Z");
    expect(ics).toContain("DTSTART:20240201T000000Z");
  });

  it("uses CRLF endings and a trailing CRLF", () => {
    const ics = streamToIcs(stream(), NOW);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("escapes backslashes, semicolons and commas in text", () => {
    const ics = unfold(streamToIcs(stream({ id: "a,b;c\\d" }), NOW));
    expect(ics).toContain("Stream #a\\,b\\;c\\\\d");
  });

  it("folds lines longer than 75 characters and unfolds back to the original", () => {
    const longId = "x".repeat(120);
    const ics = streamToIcs(stream({ id: longId }), NOW);
    for (const line of ics.split("\r\n")) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
    expect(unfold(ics)).toContain(`Stream #${longId}`);
  });
});
