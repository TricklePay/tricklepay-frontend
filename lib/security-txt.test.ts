import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("security.txt", () => {
  it("contains a contact and an unexpired Expires date", () => {
    const content = readFileSync(
      resolve(process.cwd(), "public/.well-known/security.txt"),
      "utf8",
    );
    expect(content).toMatch(/^Contact:\s+\S+/m);

    const match = content.match(/^Expires:\s+(\S+)/m);
    expect(match).not.toBeNull();
    const expiresAt = Date.parse(match![1]);
    expect(Number.isNaN(expiresAt)).toBe(false);
    expect(expiresAt).toBeGreaterThan(Date.now());
  });
});
