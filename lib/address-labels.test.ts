/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADDRESS_LABELS_CHANGED_EVENT,
  ADDRESS_LABELS_STORAGE_KEY,
  MAX_LABEL_LENGTH,
  readAddressLabels,
  removeAddressLabel,
  setAddressLabel,
} from "@/lib/address-labels";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("readAddressLabels", () => {
  it("returns an empty book when nothing is stored", () => {
    expect(readAddressLabels()).toEqual({});
  });

  it("returns an empty book for corrupt JSON", () => {
    window.localStorage.setItem(ADDRESS_LABELS_STORAGE_KEY, "{not json");
    expect(readAddressLabels()).toEqual({});
  });

  it("returns an empty book when the stored value is an array", () => {
    window.localStorage.setItem(ADDRESS_LABELS_STORAGE_KEY, JSON.stringify(["a", "b"]));
    expect(readAddressLabels()).toEqual({});
  });

  it("drops non-string and blank labels", () => {
    window.localStorage.setItem(
      ADDRESS_LABELS_STORAGE_KEY,
      JSON.stringify({ GA: 5, GB: "  ", GC: "ok" }),
    );
    expect(readAddressLabels()).toEqual({ GC: "ok" });
  });
});

describe("setAddressLabel", () => {
  it("trims the label", () => {
    setAddressLabel("GA", "  Alice  ");
    expect(readAddressLabels()).toEqual({ GA: "Alice" });
  });

  it("cuts the label at MAX_LABEL_LENGTH", () => {
    setAddressLabel("GA", "x".repeat(MAX_LABEL_LENGTH + 10));
    expect(readAddressLabels().GA).toHaveLength(MAX_LABEL_LENGTH);
  });

  it("removes the label when set to an empty string", () => {
    setAddressLabel("GA", "Alice");
    setAddressLabel("GA", "   ");
    expect(readAddressLabels()).toEqual({});
  });

  it("removeAddressLabel removes an existing label", () => {
    setAddressLabel("GA", "Alice");
    removeAddressLabel("GA");
    expect(readAddressLabels()).toEqual({});
  });

  it("fires the change event", () => {
    const listener = vi.fn();
    window.addEventListener(ADDRESS_LABELS_CHANGED_EVENT, listener);
    setAddressLabel("GA", "Alice");
    window.removeEventListener(ADDRESS_LABELS_CHANGED_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not throw when storage throws on write, and still fires the event", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const listener = vi.fn();
    window.addEventListener(ADDRESS_LABELS_CHANGED_EVENT, listener);
    expect(() => setAddressLabel("GA", "Alice")).not.toThrow();
    window.removeEventListener(ADDRESS_LABELS_CHANGED_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
