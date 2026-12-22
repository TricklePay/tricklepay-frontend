import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { config, middleware } from "@/middleware";

function request(): NextRequest {
  return new NextRequest("http://localhost/");
}

describe("CSP middleware", () => {
  it("generates a different nonce for each request", async () => {
    const a = await middleware(request());
    const b = await middleware(request());
    expect(a.headers.get("Content-Security-Policy")).not.toBe(
      b.headers.get("Content-Security-Policy"),
    );
  });

  it("sets the same policy on the request and the response, containing the nonce", async () => {
    const response = await middleware(request());
    const responsePolicy = response.headers.get("Content-Security-Policy");
    const requestPolicy = response.headers.get("x-middleware-request-content-security-policy");
    const nonce = response.headers.get("x-middleware-request-x-nonce");

    expect(responsePolicy).toBeTruthy();
    expect(requestPolicy).toBe(responsePolicy);
    expect(nonce).toBeTruthy();
    expect(responsePolicy).toContain(`'nonce-${nonce}'`);
  });

  it("matcher excludes static assets and prefetches", () => {
    const entry = config.matcher[0];
    const pattern = new RegExp(`^${entry.source}$`);

    expect(pattern.test("/streams/1")).toBe(true);
    expect(pattern.test("/_next/static/chunk.js")).toBe(false);
    expect(pattern.test("/_next/image")).toBe(false);
    expect(pattern.test("/favicon.ico")).toBe(false);

    const missing = entry.missing.map((m) => `${m.key}${"value" in m ? `=${m.value}` : ""}`);
    expect(missing).toEqual(["next-router-prefetch", "purpose=prefetch"]);
  });
});
