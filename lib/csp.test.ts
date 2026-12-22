import { describe, expect, it } from "vitest";

import { buildCsp } from "@/lib/csp";

const NONCE = "abc123";
const HASH = "THEMEHASH=";

function directive(policy: string, name: string): string {
  const found = policy.split("; ").find((part) => part.startsWith(`${name} `));
  if (!found) throw new Error(`missing directive ${name}`);
  return found;
}

describe("buildCsp", () => {
  it("production script-src has the nonce, hash and strict-dynamic, and no unsafe-inline", () => {
    const scriptSrc = directive(buildCsp(NONCE, HASH, true), "script-src");
    expect(scriptSrc).toContain(`'nonce-${NONCE}'`);
    expect(scriptSrc).toContain(`'sha256-${HASH}'`);
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
  });

  it("development script-src allows unsafe-inline and unsafe-eval, without nonce or hash", () => {
    const scriptSrc = directive(buildCsp(NONCE, HASH, false), "script-src");
    expect(scriptSrc).toBe("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
  });

  it("locks down frame-ancestors, object-src and base-uri", () => {
    const policy = buildCsp(NONCE, HASH, true);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
  });

  it("connect-src has no duplicate sources", () => {
    const sources = directive(buildCsp(NONCE, HASH, true), "connect-src").split(" ").slice(1);
    expect(sources).toContain("'self'");
    expect(new Set(sources).size).toBe(sources.length);
  });

  it("adds report-uri and report-to only when a report URI is provided", () => {
    const withoutReport = buildCsp(NONCE, HASH, true, "");
    expect(withoutReport).not.toContain("report-uri");
    expect(withoutReport).not.toContain("report-to");

    const withReport = buildCsp(NONCE, HASH, true, "https://csp.example.com/report");
    expect(withReport).toContain("report-uri https://csp.example.com/report");
    expect(withReport).toContain("report-to csp-endpoint");
  });
});
