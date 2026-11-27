import { describe, expect, it } from "vitest";

import robots from "./robots";

describe("robots", () => {
  it("disallows all crawlers from the entire site", () => {
    const result = robots();
    expect(result.rules).toBeDefined();
    
    if (Array.isArray(result.rules)) {
      expect(result.rules[0].userAgent).toBe("*");
      expect(result.rules[0].disallow).toBe("/");
    } else {
      expect(result.rules.userAgent).toBe("*");
      expect(result.rules.disallow).toBe("/");
    }
  });

  it("does not set a sitemap when blocking all crawlers", () => {
    const result = robots();
    expect(result.sitemap).toBeUndefined();
  });
});
