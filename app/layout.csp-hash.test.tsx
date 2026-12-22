import { createHash } from "node:crypto";

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import RootLayout from "./layout";

// Keep the render to the layout itself: only the inline theme script matters.
vi.mock("@/components/footer", () => ({ Footer: () => null }));
vi.mock("@/components/header", () => ({ Header: () => null }));
vi.mock("@/components/indexer-lag-banner", () => ({ IndexerLagBanner: () => null }));
vi.mock("@/components/offline-banner", () => ({ OfflineBanner: () => null }));
vi.mock("@/components/skip-link", () => ({ SkipLink: () => null }));
vi.mock("@/components/theme-provider", () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/wallet-provider", () => ({
  WalletProvider: ({ children }: { children: React.ReactNode }) => children,
}));

describe("inline theme script", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("has the sha256 that middleware.ts puts in script-src", async () => {
    const html = renderToStaticMarkup(RootLayout({ children: null }));
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1];
    expect(script, "app/layout.tsx renders no inline <script>").toBeTruthy();
    const layoutHash = createHash("sha256").update(script as string, "utf8").digest("base64");

    // Production is the only mode where script-src carries the hash.
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const { NextRequest } = await import("next/server");
    const { middleware } = await import("@/middleware");
    const response = await middleware(new NextRequest("http://localhost/"));
    const csp = response.headers.get("content-security-policy") ?? "";
    const middlewareHash = /'sha256-([^']+)'/.exec(csp)?.[1];

    expect(
      middlewareHash,
      `app/layout.tsx renders a theme script with sha256-${layoutHash}, but middleware.ts allows sha256-${middlewareHash}. Keep both on THEME_INIT_SCRIPT in lib/theme.ts.`,
    ).toBe(layoutHash);
  });
});
