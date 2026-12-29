import { afterEach, describe, expect, it, vi } from "vitest";

import {
  formatAmount,
  formatAmountLocale,
  formatDuration,
  formatMaxWithdrawHint,
  formatTime,
  DEFAULT_TIME_FORMAT_OPTIONS,
  formatTokenAmount,
  formatTokenRate,
  formatTokenDisplay,
  relativeTime,
  timeAgo,
  timeRemaining,
  truncateAddress,
} from "@/lib/format";
import { nativeAssetContractId } from "@/lib/native-asset";
import { clearTokenMetadataCache, setCachedTokenMetadata } from "@/lib/token-metadata";

describe("formatAmount", () => {
  it("formats display amounts with locale grouping and decimal marks", () => {
    expect(formatAmountLocale("1000000000", 7, "en-US")).toBe("100");
    expect(formatAmountLocale("123456789012345", 7, "de-DE")).toBe("12.345.678,9012345");
  });
  it("formats whole amounts without a decimal point", () => {
    expect(formatAmount("0")).toBe("0");
    expect(formatAmount("10000000")).toBe("1");
    expect(formatAmount("1230000000")).toBe("123");
  });

  it("trims trailing zeros from the fraction", () => {
    expect(formatAmount("15000000")).toBe("1.5");
    expect(formatAmount("12500000")).toBe("1.25");
    expect(formatAmount("1200000")).toBe("0.12");
  });

  it("keeps significant zeros inside the fraction", () => {
    expect(formatAmount("10050000")).toBe("1.005");
    expect(formatAmount("10000001")).toBe("1.0000001");
  });

  it("pads sub-unit amounts to seven decimals", () => {
    expect(formatAmount("1")).toBe("0.0000001");
    expect(formatAmount("10")).toBe("0.000001");
    expect(formatAmount("9999999")).toBe("0.9999999");
  });

  it("formats the smallest and largest fractions of a unit", () => {
    expect(formatAmount("10000001")).toBe("1.0000001");
    expect(formatAmount("19999999")).toBe("1.9999999");
  });

  it("handles amounts beyond Number.MAX_SAFE_INTEGER without precision loss", () => {
    expect(formatAmount("123456789012345")).toBe("12345678.9012345");
    expect(formatAmount("170141183460469231731687303715884105727")).toBe(
      "17014118346046923173168730371588.4105727",
    );
  });

  it("throws on values that are not integers", () => {
    expect(() => formatAmount("1.5")).toThrow();
    expect(() => formatAmount("abc")).toThrow();
  });

  it("treats an empty string as zero, the way BigInt does", () => {
    expect(formatAmount("")).toBe("0");
  });

  it("formats 6-decimal token amounts accurately", () => {
    expect(formatAmount("1000000", 6)).toBe("1");
    expect(formatAmount("1500000", 6)).toBe("1.5");
    expect(formatAmount("1234567", 6)).toBe("1.234567");
    expect(formatAmount("1", 6)).toBe("0.000001");
  });

  it("formats 7-decimal token amounts accurately", () => {
    expect(formatAmount("10000000", 7)).toBe("1");
    expect(formatAmount("15000000", 7)).toBe("1.5");
    expect(formatAmount("1", 7)).toBe("0.0000001");
  });

  it("formats 18-decimal token amounts accurately", () => {
    expect(formatAmount("1000000000000000000", 18)).toBe("1");
    expect(formatAmount("1500000000000000000", 18)).toBe("1.5");
    expect(formatAmount("1", 18)).toBe("0.000000000000000001");
  });
});


describe("formatAmount boundaries", () => {
  it("renders zero as a visible '0', never an empty string", () => {
    expect(formatAmount("0")).toBe("0");
    expect(formatAmount("0000000")).toBe("0");
    expect(formatMaxWithdrawHint("0")).toBe("Maximum withdrawable amount: 0");
  });

  it("keeps every digit of amounts near the i128 maximum", () => {
    // i128::MAX, the largest amount the contract can hold.
    expect(formatAmount("170141183460469231731687303715884105727")).toBe(
      "17014118346046923173168730371588.4105727",
    );
    // A single stroop above a huge whole amount must survive, not round away.
    expect(formatAmount("100000000000000000000000000000000000001")).toBe(
      "10000000000000000000000000000000.0000001",
    );
    // u64::MAX, past where Number would start dropping digits.
    expect(formatAmount("18446744073709551615")).toBe("1844674407370.9551615");
  });

  it("renders huge whole amounts without a decimal point", () => {
    expect(formatAmount("100000000000000000000000000000000000000")).toBe(
      "10000000000000000000000000000000",
    );
  });
});

describe("truncateAddress", () => {
  it("keeps the first four and last four characters", () => {
    expect(truncateAddress("GABCDEFGHIJKLMNOPQRSTUVWXYZ234567")).toBe("GABC...4567");
  });

  it("truncates contract addresses the same way", () => {
    expect(truncateAddress("CABCDEFGHIJKLMNOPQRSTUVWXYZ234567")).toBe("CABC...4567");
  });

  it("leaves short strings recognisable", () => {
    expect(truncateAddress("GABC1234")).toBe("GABC...1234");
  });

  it("does not alter the case of the characters it keeps", () => {
    // Truncation must never normalize case: if it did, two addresses that
    // differ only in case — and are therefore different accounts — could
    // truncate to the same displayed string.
    expect(truncateAddress("gabcdefghijklmnopqrstuvwxyz234567")).toBe("gabc...4567");
    expect(truncateAddress("GaBcDeFgHiJkLmNoPqRsTuVwXyZ234567")).toBe("GaBc...4567");
  });

  it("handles an empty string without throwing", () => {
    expect(truncateAddress("")).toBe("...");
  });

  it("handles a string shorter than the kept edges by overlapping head and tail", () => {
    // Below 8 characters, the leading 4 and trailing 4 slices overlap — this
    // documents the current behaviour rather than hiding it.
    expect(truncateAddress("GAB")).toBe("GAB...GAB");
    expect(truncateAddress("G")).toBe("G...G");
  });
});

describe("formatTokenDisplay", () => {
  it("returns the symbol for the native asset contract", () => {
    expect(
      formatTokenDisplay(nativeAssetContractId()),
    ).toBe("XLM");
  });

  it("returns the symbol for a dynamically cached token contract", () => {
    const DYNAMIC_TOKEN = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
    setCachedTokenMetadata(DYNAMIC_TOKEN, { symbol: "EURC", name: "Euro Coin" });
    try {
      expect(formatTokenDisplay(DYNAMIC_TOKEN)).toBe("EURC");
    } finally {
      clearTokenMetadataCache();
    }
  });

  it("falls back to the truncated address for unknown contracts", () => {
    expect(formatTokenDisplay("CABCDEFGHIJKLMNOPQRSTUVWXYZ234567")).toBe("CABC...4567");
  });
});

describe("formatTokenAmount", () => {
  const NATIVE_CONTRACT = nativeAssetContractId();

  it("appends the symbol for the native asset contract", () => {
    expect(formatTokenAmount("12500000", NATIVE_CONTRACT)).toBe("1.25 XLM");
  });

  it("appends the symbol for a dynamically cached token contract", () => {
    const DYNAMIC_TOKEN = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
    setCachedTokenMetadata(DYNAMIC_TOKEN, { symbol: "EURC", name: "Euro Coin" });
    try {
      expect(formatTokenAmount("12500000", DYNAMIC_TOKEN)).toBe("1.25 EURC");
    } finally {
      clearTokenMetadataCache();
    }
  });

  it("keeps an unknown token amount compact", () => {
    expect(formatTokenAmount("12500000", "CUNKNOWN")).toBe("1.25");
  });
});

describe("formatTokenRate", () => {
  const NATIVE_CONTRACT = nativeAssetContractId();

  it("uses the symbol in a native-token rate", () => {
    expect(formatTokenRate("12500000", NATIVE_CONTRACT)).toBe("1.25 XLM/day");
  });

  it("uses the symbol for a dynamically cached token contract", () => {
    const DYNAMIC_TOKEN = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
    setCachedTokenMetadata(DYNAMIC_TOKEN, { symbol: "EURC", name: "Euro Coin" });
    try {
      expect(formatTokenRate("12500000", DYNAMIC_TOKEN)).toBe("1.25 EURC/day");
    } finally {
      clearTokenMetadataCache();
    }
  });

  it("keeps an unknown-token rate readable", () => {
    expect(formatTokenRate("12500000", "CUNKNOWN")).toBe("1.25 tokens/day");
  });
});

describe("timeRemaining", () => {
  const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);
  const at = (offsetSeconds: number) => String(Math.floor(NOW / 1000) + offsetSeconds);

  function freeze() {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports days and hours when more than a day remains", () => {
    freeze();
    expect(timeRemaining(at(86400 * 2 + 3600 * 3))).toBe("ends in 2d 3h");
  });

  it("reports hours and minutes when less than a day remains", () => {
    freeze();
    expect(timeRemaining(at(3600 * 5 + 60 * 30))).toBe("ends in 5h 30m");
  });

  it("reports minutes only when less than an hour remains", () => {
    freeze();
    expect(timeRemaining(at(60 * 45))).toBe("ends in 45m");
  });

  it("collapses sub-minute remainders", () => {
    freeze();
    expect(timeRemaining(at(59))).toBe("ends in under a minute");
    expect(timeRemaining(at(1))).toBe("ends in under a minute");
  });

  it("reports ended at and after the end time", () => {
    freeze();
    expect(timeRemaining(at(0))).toBe("ended");
    expect(timeRemaining(at(-1))).toBe("ended");
    expect(timeRemaining(at(-86400 * 30))).toBe("ended");
  });

  it("omits the smaller unit when it is zero", () => {
    freeze();
    expect(timeRemaining(at(86400 * 3))).toBe("ends in 3d 0h");
    expect(timeRemaining(at(3600 * 2))).toBe("ends in 2h 0m");
  });
});

describe("formatDuration", () => {
  it("formats known spans with the larger units first", () => {
    expect(formatDuration(60n)).toBe("1m");
    expect(formatDuration(3600n * 5n + 60n * 30n)).toBe("5h 30m");
    expect(formatDuration(86_400n * 2n + 3_600n * 3n)).toBe("2d 3h");
  });

  it("keeps a zero smaller unit for legibility", () => {
    expect(formatDuration(3600n * 2n)).toBe("2h 0m");
    expect(formatDuration(86_400n * 3n)).toBe("3d 0h");
  });

  it("collapses sub-minute spans", () => {
    expect(formatDuration(59n)).toBe("under a minute");
    expect(formatDuration(1n)).toBe("under a minute");
  });

  it("drops seconds from minute-and-above spans", () => {
    expect(formatDuration(100n)).toBe("1m");
    expect(formatDuration(3661n)).toBe("1h 1m");
    expect(formatDuration(90_000n)).toBe("1d 1h");
  });

  it("returns null for zero and negative spans", () => {
    expect(formatDuration(0n)).toBeNull();
    expect(formatDuration(-1n)).toBeNull();
    expect(formatDuration(-86_400n)).toBeNull();
  });
});

describe("relativeTime", () => {
  const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);
  const at = (offsetSeconds: number) => String(Math.floor(NOW / 1000) + offsetSeconds);

  function freeze() {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns future countdown with the supplied verb", () => {
    freeze();
    expect(relativeTime(at(86400 * 2 + 3600 * 3), "starts")).toBe("starts in 2d 3h");
    expect(relativeTime(at(3600 * 5 + 60 * 30), "ends")).toBe("ends in 5h 30m");
    expect(relativeTime(at(60 * 45), "cliff")).toBe("cliff in 45m");
  });

  it("collapses sub-minute future spans", () => {
    freeze();
    expect(relativeTime(at(59), "starts")).toBe("starts in under a minute");
    expect(relativeTime(at(1), "cliff")).toBe("cliff in under a minute");
  });

  it("returns the past-tense form for ends and starts", () => {
    freeze();
    expect(relativeTime(at(0), "ends")).toBe("ended");
    expect(relativeTime(at(-1), "ends")).toBe("ended");
    expect(relativeTime(at(-100), "starts")).toBe("started");
  });

  it("returns a generic past form for other verbs", () => {
    freeze();
    expect(relativeTime(at(-1), "cliff")).toBe("cliff passed");
  });
});

describe("timeAgo", () => {
  const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);

  it("reads as just now for a few seconds", () => {
    expect(timeAgo(NOW, NOW)).toBe("just now");
    expect(timeAgo(NOW - 4_000, NOW)).toBe("just now");
  });

  it("counts seconds once distinguishable from just now", () => {
    expect(timeAgo(NOW - 5_000, NOW)).toBe("5 seconds ago");
    expect(timeAgo(NOW - 12_000, NOW)).toBe("12 seconds ago");
    expect(timeAgo(NOW - 59_000, NOW)).toBe("59 seconds ago");
  });

  it("switches to minutes at 60 seconds, singular at exactly one", () => {
    expect(timeAgo(NOW - 60_000, NOW)).toBe("1 minute ago");
    expect(timeAgo(NOW - 90_000, NOW)).toBe("1 minute ago");
    expect(timeAgo(NOW - 2 * 60_000, NOW)).toBe("2 minutes ago");
    expect(timeAgo(NOW - 59 * 60_000, NOW)).toBe("59 minutes ago");
  });

  it("switches to hours at 60 minutes, singular at exactly one", () => {
    expect(timeAgo(NOW - 60 * 60_000, NOW)).toBe("1 hour ago");
    expect(timeAgo(NOW - 3 * 3600_000, NOW)).toBe("3 hours ago");
    expect(timeAgo(NOW - 23 * 3600_000, NOW)).toBe("23 hours ago");
  });

  it("switches to days at 24 hours, singular at exactly one", () => {
    expect(timeAgo(NOW - 24 * 3600_000, NOW)).toBe("1 day ago");
    expect(timeAgo(NOW - 5 * 24 * 3600_000, NOW)).toBe("5 days ago");
  });

  it("never reads as negative when the clock is briefly behind the timestamp", () => {
    expect(timeAgo(NOW + 2_000, NOW)).toBe("just now");
  });

  it("defaults to measuring from Date.now() when nowMs is omitted", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    expect(timeAgo(NOW - 12_000)).toBe("12 seconds ago");
    vi.useRealTimers();
  });
});

describe("formatTime", () => {
  // 1767268800 is 2026-01-01 12:00:00 UTC
  const FIXED_UNIX = "1767268800";

  it("pins the formatted output for a fixed locale and UTC zone", () => {
    const formatted = formatTime(FIXED_UNIX, { timeZone: "UTC" }, "en-US");
    expect(formatted).toBe("Jan 1, 2026, 12:00 PM UTC");
  });

  it("pins the formatted output for another fixed time zone (America/New_York)", () => {
    const formatted = formatTime(FIXED_UNIX, { timeZone: "America/New_York" }, "en-US");
    expect(formatted).toBe("Jan 1, 2026, 7:00 AM EST");
  });

  it("ensures the time zone name is visible in the formatted string", () => {
    const formatted = formatTime(FIXED_UNIX, { timeZone: "UTC" });
    expect(formatted).toContain("UTC");
  });

  it("allows overriding specific Intl options while retaining defaults", () => {
    const formatted = formatTime(
      FIXED_UNIX,
      { timeZone: "UTC", hour12: false },
      "en-US",
    );
    expect(formatted).toBe("Jan 1, 2026, 12:00 UTC");
  });

  it("exports explicit default format options covering date, time, and timezone", () => {
    expect(DEFAULT_TIME_FORMAT_OPTIONS).toEqual({
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });
  });
});


describe("formatTime beyond the Date range", () => {
  it.each(["18446744073709551615", "8640000000001"])("renders fixed text for %s", (seconds) => {
    expect(formatTime(seconds)).toBe("Far in the future");
  });

  it("still formats a normal time", () => {
    expect(formatTime("1700000000", { timeZone: "UTC" }, "en-US")).toContain("2023");
  });
});
