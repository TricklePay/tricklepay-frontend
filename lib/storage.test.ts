import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  readLocalStorage,
  removeLocalStorage,
  writeLocalStorage,
} from "@/lib/storage";

describe("local storage helper", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reads, writes, and removes keys", () => {
    expect(readLocalStorage("k")).toBeNull();
    writeLocalStorage("k", "v");
    expect(readLocalStorage("k")).toBe("v");
    removeLocalStorage("k");
    expect(readLocalStorage("k")).toBeNull();
  });

  it("handles storage errors without throwing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("denied");
    });

    expect(readLocalStorage("k")).toBeNull();
    expect(() => writeLocalStorage("k", "v")).not.toThrow();
    expect(() => removeLocalStorage("k")).not.toThrow();
  });
});
