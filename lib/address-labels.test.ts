/* @vitest-environment jsdom */

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ADDRESS_LABELS_CHANGED_EVENT,
  ADDRESS_LABELS_STORAGE_KEY,
  MAX_LABEL_LENGTH,
  readAddressLabels,
  removeAddressLabel,
  setAddressLabel,
} from "./address-labels";

const store: Record<string, string> = {};

const storageMock = {
  getItem: vi.fn((key: string): string | null => store[key] ?? null),
  setItem: vi.fn((key: string, value: string) => {
    store[key] = value;
  }),
  removeItem: vi.fn((key: string) => {
    delete store[key];
  }),
  clear: vi.fn(() => {
    for (const key of Object.keys(store)) delete store[key];
  }),
  get length() {
    return Object.keys(store).length;
  },
  key: vi.fn((index: number): string | null => Object.keys(store)[index] ?? null),
};

const ADDR_1 = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const ADDR_2 = "GB7TAYRUZGE6TVT7K555Z32S32345678901234567890123456789012";

describe("address-labels", () => {
  beforeEach(() => {
    for (const key of Object.keys(store)) delete store[key];
    vi.restoreAllMocks();
    vi.stubGlobal("localStorage", storageMock);
    storageMock.getItem.mockImplementation((key: string) => store[key] ?? null);
    storageMock.setItem.mockImplementation((key: string, value: string) => {
      store[key] = value;
    });
  });

  it("returns an empty object when storage is empty, corrupt, an array, or has non-string values", () => {
    expect(readAddressLabels()).toEqual({});

    store[ADDRESS_LABELS_STORAGE_KEY] = "{not-json";
    expect(readAddressLabels()).toEqual({});

    store[ADDRESS_LABELS_STORAGE_KEY] = JSON.stringify(["a", "b"]);
    expect(readAddressLabels()).toEqual({});

    store[ADDRESS_LABELS_STORAGE_KEY] = JSON.stringify({
      [ADDR_1]: 123,
      [ADDR_2]: "   ",
      valid: "  Alice  ",
    });
    expect(readAddressLabels()).toEqual({ valid: "Alice" });
  });

  it("trims, truncates to MAX_LABEL_LENGTH, removes on empty label, and dispatches change event", () => {
    const onChanged = vi.fn();
    window.addEventListener(ADDRESS_LABELS_CHANGED_EVENT, onChanged);

    const longLabel = `  ${"a".repeat(MAX_LABEL_LENGTH + 15)}  `;
    setAddressLabel(ADDR_1, longLabel);

    expect(readAddressLabels()).toEqual({
      [ADDR_1]: "a".repeat(MAX_LABEL_LENGTH),
    });
    expect(onChanged).toHaveBeenCalledTimes(1);

    setAddressLabel(ADDR_1, "   ");
    expect(readAddressLabels()).toEqual({});
    expect(onChanged).toHaveBeenCalledTimes(2);

    setAddressLabel(ADDR_2, "Bob");
    removeAddressLabel(ADDR_2);
    expect(readAddressLabels()).toEqual({});
    expect(onChanged).toHaveBeenCalledTimes(4);

    window.removeEventListener(ADDRESS_LABELS_CHANGED_EVENT, onChanged);
  });

  it("does not throw and still dispatches change event when localStorage.setItem throws", () => {
    const onChanged = vi.fn();
    window.addEventListener(ADDRESS_LABELS_CHANGED_EVENT, onChanged);

    storageMock.setItem.mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(() => setAddressLabel(ADDR_1, "Treasury")).not.toThrow();
    expect(onChanged).toHaveBeenCalledTimes(1);

    window.removeEventListener(ADDRESS_LABELS_CHANGED_EVENT, onChanged);
  });
});
