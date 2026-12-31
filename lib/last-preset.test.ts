/* @vitest-environment jsdom */

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearLastPreset,
  LAST_PRESET_STORAGE_KEY,
  readLastPreset,
  writeLastPreset,
} from "./last-preset";

// Node 25 exposes a built-in localStorage that conflicts with jsdom's
// implementation. Provide a working in-memory substitute so the functions
// behave the same way they do in a real browser.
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

describe("last-preset", () => {
  beforeEach(() => {
    for (const key of Object.keys(store)) delete store[key];
    vi.stubGlobal("localStorage", storageMock);
    Object.defineProperty(window, "localStorage", {
      value: storageMock,
      writable: true,
      configurable: true,
    });
  });

  it("stores a preset id and reads the preset back", () => {
    writeLastPreset("one-year-three-month-cliff");

    expect(store[LAST_PRESET_STORAGE_KEY]).toBe("one-year-three-month-cliff");
    expect(readLastPreset()?.id).toBe("one-year-three-month-cliff");
  });

  it("never stores an unknown id", () => {
    writeLastPreset("ten-years");
    writeLastPreset("");

    expect(store[LAST_PRESET_STORAGE_KEY]).toBeUndefined();
    expect(readLastPreset()).toBeNull();
  });

  it("ignores an id in storage that is no longer a preset", () => {
    store[LAST_PRESET_STORAGE_KEY] = "removed-preset";

    expect(readLastPreset()).toBeNull();
  });

  it("clears the remembered preset", () => {
    writeLastPreset("one-month-linear");
    expect(readLastPreset()?.id).toBe("one-month-linear");

    clearLastPreset();

    expect(readLastPreset()).toBeNull();
  });
});
