import type { JSX } from "react";

import { TokenDisplay } from "@/components/token-display";
import { config } from "@/lib/config";
import { contractExplorerUrl } from "@/lib/explorer";

/**
 * A token's identity, linked to its contract page on Stellar Expert for the
 * active network, so an unrecognised token can be checked in one click.
 */
export function TokenExplorerLink({ token }: { token: string }): JSX.Element {
  return (
    <a
      href={contractExplorerUrl(token, config.network)}
      target="_blank"
      rel="noopener noreferrer"
      className="underline hover:text-neutral-100"
    >
      <TokenDisplay token={token} />
      <span className="sr-only"> (view token on Stellar Expert, opens in a new tab)</span>
    </a>
  );
}
