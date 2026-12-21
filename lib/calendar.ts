// Builds an iCalendar (RFC 5545) file with the cliff and end of a stream, so a
// recipient can set a reminder in their own calendar. Kept free of the DOM so
// it can be unit tested headlessly; downloadIcs below is the only DOM glue.
//
// Every time is written in UTC ("Z" form), so the reminder lands on the same
// instant in any calendar app regardless of the viewer's timezone.

import { downloadBlob } from "@/lib/download";
import { formatTokenDisplay } from "@/lib/format";
import { isBeyondDateRange } from "@/lib/timezone";
import type { TimelineEntry } from "@/lib/withdrawal-timeline";
import type { StreamView } from "@/types/stream";

// RFC 5545 section 3.1: lines longer than 75 octets are folded with CRLF + space.
const MAX_LINE_LENGTH = 75;

/** Thrown for a time that is too far in the future to write to a calendar. */
export class CalendarTimeRangeError extends RangeError {
  constructor(readonly unixSeconds: string) {
    super(`Time ${unixSeconds} is outside the range a calendar file can hold.`);
    this.name = "CalendarTimeRangeError";
  }
}

function icsUtc(unixSeconds: string): string {
  if (isBeyondDateRange(unixSeconds)) throw new CalendarTimeRangeError(unixSeconds);
  return new Date(Number(unixSeconds) * 1000)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

const encoder = new TextEncoder();

// The limit counts octets, not characters, and a fold never lands inside a
// character. The first line holds 75 octets, and each continuation line holds
// 74 plus the leading space.
function foldLine(line: string): string {
  if (encoder.encode(line).length <= MAX_LINE_LENGTH) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  let limit = MAX_LINE_LENGTH;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > limit) {
      parts.push(current);
      current = "";
      size = 0;
      limit = MAX_LINE_LENGTH - 1;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function event(streamId: string, token: string, kind: "cliff" | "end", unixSeconds: string, stamp: string): string[] {
  const label = kind === "cliff" ? "cliff unlocks" : "stream ends";
  return [
    "BEGIN:VEVENT",
    `UID:tricklepay-stream-${streamId}-${kind}@tricklepay`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsUtc(unixSeconds)}`,
    `SUMMARY:${escapeText(`Stream #${streamId} (${formatTokenDisplay(token)}): ${label}`)}`,
    "END:VEVENT",
  ];
}

// Wraps VEVENT blocks in one VCALENDAR. Shared by the stream page and the
// upcoming withdrawals export, so both files have the same shape.
function calendar(events: string[][]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TricklePay//Stream//EN",
    "CALSCALE:GREGORIAN",
    ...events.flat(),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/**
 * Builds the calendar document for a stream: one event for the cliff (when the
 * stream has one) and one for the end. Event titles carry the stream id and the
 * token. Lines are joined with CRLF, including a trailing CRLF.
 */
export function streamToIcs(stream: StreamView, now: Date = new Date()): string {
  const stamp = icsUtc(String(Math.floor(now.getTime() / 1000)));
  const events: string[][] = [];
  if (stream.cliffTime !== stream.startTime) {
    events.push(event(stream.id, stream.token, "cliff", stream.cliffTime, stamp));
  }
  events.push(event(stream.id, stream.token, "end", stream.endTime, stamp));
  return calendar(events);
}

/**
 * Builds one calendar document for the upcoming withdrawals list. Each entry
 * keeps the UID the stream page uses (stream id and kind), so it is unique per
 * entry and stable across downloads.
 */
export function timelineToIcs(entries: TimelineEntry[], now: Date = new Date()): string {
  const stamp = icsUtc(String(Math.floor(now.getTime() / 1000)));
  return calendar(entries.map((e) => event(e.streamId, e.token, e.kind, e.time.toString(), stamp)));
}

export function downloadIcs(filename: string, ics: string): void {
  downloadBlob(filename, new Blob([ics], { type: "text/calendar;charset=utf-8" }));
}
