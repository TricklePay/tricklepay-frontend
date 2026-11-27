import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("manifest", () => {
  it("includes the app name and start URL", () => {
    const result = manifest();
    expect(result.name).toBe("TricklePay");
    expect(result.start_url).toBe("/");
  });

  it("sets standalone display mode", () => {
    const result = manifest();
    expect(result.display).toBe("standalone");
  });

  it("includes icon entries", () => {
    const result = manifest();
    expect(result.icons).toBeDefined();
    expect(result.icons!.length).toBeGreaterThan(0);
    expect(result.icons![0].src).toBeTruthy();
  });
});
