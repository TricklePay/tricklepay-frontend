// Helpers for the dashboard's "withdraw all available" action.

import { formatTokenAmount } from "@/lib/format";
import type { StreamView } from "@/types/stream";

/** A stream's withdrawable amount, or null when the API sent a value that is not an integer. */
function parseWithdrawable(stream: StreamView): bigint | null {
  try {
    return BigInt(stream.withdrawable);
  } catch {
    return null;
  }
}

/** Incoming streams of this wallet that have something to withdraw right now. */
export function withdrawableStreams(streams: StreamView[], walletAddress: string): StreamView[] {
  return streams.filter((stream) => {
    if (stream.recipient !== walletAddress || stream.status !== "streaming") return false;
    const amount = parseWithdrawable(stream);
    return amount !== null && amount > 0n;
  });
}

/** Total withdrawable per token across the given streams, formatted for display. */
export function withdrawableTotals(streams: StreamView[]): string[] {
  const totals = new Map<string, bigint>();
  for (const stream of streams) {
    const amount = parseWithdrawable(stream);
    if (amount === null) continue;
    totals.set(stream.token, (totals.get(stream.token) ?? 0n) + amount);
  }
  return [...totals.entries()].map(([token, amount]) => formatTokenAmount(amount.toString(), token));
}
