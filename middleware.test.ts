import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { middleware } from "./middleware";

describe("middleware", () => {
  it("sets a Content-Security-Policy on the response", async () => {
    const response = await middleware(new NextRequest("http://localhost/"));
    const csp = response.headers.get("Content-Security-Policy");

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
