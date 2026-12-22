import { afterEach, describe, expect, it, vi } from "vitest";

import { streamsCsvFilename, utcDateStamp } from "@/lib/export-filename";

afterEach(() => {
  vi.useRealTimers();
});

describe("utcDateStamp", () => {
  it("formats the UTC date as YYYY-MM-DD", () => {
    expect(utcDateStamp(new Date("2026-11-22T10:30:00Z"))).toBe("2026-11-22");
  });

  it("uses the UTC date, not the local one, near midnight", () => {
    expect(utcDateStamp(new Date("2026-11-22T23:59:59Z"))).toBe("2026-11-22");
    expect(utcDateStamp(new Date("2026-11-23T00:00:00Z"))).toBe("2026-11-23");
  });

  it("defaults to the current time, which tests can set", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-05T08:00:00Z"));
    expect(utcDateStamp()).toBe("2026-01-05");
  });
});

describe("streamsCsvFilename", () => {
  it("puts the role and the UTC date in the name", () => {
    const now = new Date("2026-11-22T10:30:00Z");
    expect(streamsCsvFilename("Incoming", now)).toBe("tricklepay-incoming-streams-2026-11-22.csv");
    expect(streamsCsvFilename("outgoing", now)).toBe("tricklepay-outgoing-streams-2026-11-22.csv");
  });
});
