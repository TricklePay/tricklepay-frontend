import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockConfig } = vi.hoisted(() => ({ mockConfig: { network: "testnet" } }));

vi.mock("@/lib/config", () => ({ config: mockConfig }));
vi.mock("@/components/token-display", () => ({
  TokenDisplay: ({ token }: { token: string }) => <span>{token}</span>,
}));

import { TokenExplorerLink } from "./token-explorer-link";

const TOKEN = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";

function render(): string {
  return renderToStaticMarkup(<TokenExplorerLink token={TOKEN} />);
}

describe("TokenExplorerLink", () => {
  beforeEach(() => {
    mockConfig.network = "testnet";
  });

  it("links to the token contract on the testnet explorer", () => {
    expect(render()).toContain(`href="https://stellar.expert/explorer/testnet/contract/${TOKEN}"`);
  });

  it("links to the token contract on the public (mainnet) explorer", () => {
    mockConfig.network = "mainnet";
    expect(render()).toContain(`href="https://stellar.expert/explorer/public/contract/${TOKEN}"`);
  });

  it("opens in a new tab with a screen reader hint", () => {
    const html = render();
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("opens in a new tab");
  });
});
