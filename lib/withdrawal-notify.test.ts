/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  crossedThreshold,
  notifyStorageKey,
  readNotifyOptIn,
  withdrawNotifyThreshold,
  writeNotifyOptIn,
} from "@/lib/withdrawal-notify";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("opt-in storage", () => {
  it("is false by default and round-trips per stream", () => {
    expect(readNotifyOptIn("1")).toBe(false);
    writeNotifyOptIn("1", true);
    expect(readNotifyOptIn("1")).toBe(true);
    expect(readNotifyOptIn("2")).toBe(false);
    writeNotifyOptIn("1", false);
    expect(readNotifyOptIn("1")).toBe(false);
    expect(window.localStorage.getItem(notifyStorageKey("1"))).toBeNull();
  });

  it("does not throw when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(readNotifyOptIn("1")).toBe(false);
    expect(() => writeNotifyOptIn("1", true)).not.toThrow();
  });
});

describe("withdrawNotifyThreshold", () => {
  it("is one whole token for 0, 6 and 7 decimals", () => {
    expect(withdrawNotifyThreshold(1_000_000_000n, 0)).toBe(1n);
    expect(withdrawNotifyThreshold(1_000_000_000n, 6)).toBe(1_000_000n);
    expect(withdrawNotifyThreshold(1_000_000_000n, 7)).toBe(10_000_000n);
  });

  it("is the full amount for a stream smaller than one token", () => {
    expect(withdrawNotifyThreshold(500n, 7)).toBe(500n);
  });
});

describe("crossedThreshold", () => {
  it("never fires on the first reading", () => {
    expect(crossedThreshold(null, 10n, 5n)).toEqual({ above: true, fire: false });
    expect(crossedThreshold(null, 1n, 5n)).toEqual({ above: false, fire: false });
  });

  it("fires on the crossing only, and re-arms after dropping below", () => {
    expect(crossedThreshold(false, 5n, 5n)).toEqual({ above: true, fire: true });
    expect(crossedThreshold(true, 9n, 5n)).toEqual({ above: true, fire: false });
    expect(crossedThreshold(true, 1n, 5n)).toEqual({ above: false, fire: false });
  });

  it("never fires for a zero threshold", () => {
    expect(crossedThreshold(false, 10n, 0n)).toEqual({ above: false, fire: false });
  });
});
