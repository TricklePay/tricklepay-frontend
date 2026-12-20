// Builds an iCalendar (RFC 5545) file with the cliff and end of a stream, so a
// recipient can set a reminder in their own calendar. Kept free of the DOM so
// it can be unit tested headlessly; downloadIcs below is the only DOM glue.
//
// Every time is written in UTC ("Z" form), so the reminder lands on the same
// instant in any calendar app regardless of the viewer's timezone.

import { formatTokenDisplay } from "@/lib/format";
import type { TimelineEntry } from "@/lib/withdrawal-timeline";
import type { StreamView } from "@/types/stream";

// RFC 5545 section 3.1: lines longer than 75 octets are folded with CRLF + space.
const MAX_LINE_LENGTH = 75;

function icsUtc(unixSeconds: string): string {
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

function foldLine(line: string): string {
  if (line.length <= MAX_LINE_LENGTH) return line;
  const parts = [line.slice(0, MAX_LINE_LENGTH)];
  for (let i = MAX_LINE_LENGTH; i < line.length; i += MAX_LINE_LENGTH - 1) {
    parts.push(line.slice(i, i + MAX_LINE_LENGTH - 1));
  }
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
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}
