import { describe, expect, it } from "vitest";

import makeConfig from "./next.config";

describe("next.config headers", () => {
  it("sets Cross-Origin-Opener-Policy to same-origin", async () => {
    const config = makeConfig("phase-development-server");
    const rules = await config.headers?.();
    const globalRule = rules?.find((rule) => rule.source === "/(.*)");
    expect(globalRule?.headers).toContainEqual({
      key: "Cross-Origin-Opener-Policy",
      value: "same-origin",
    });
  });
});
