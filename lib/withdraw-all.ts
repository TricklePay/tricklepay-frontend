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

/** Most streams one `withdraw_many` transaction pays out. */
export const MAX_WITHDRAW_BATCH = 20;

/** Splits the queue into batches of at most `size` streams, keeping their order. */
export function withdrawBatches(streams: StreamView[], size = MAX_WITHDRAW_BATCH): StreamView[][] {
  const batches: StreamView[][] = [];
  for (let start = 0; start < streams.length; start += size) {
    batches.push(streams.slice(start, start + size));
  }
  return batches;
}

/**
 * The amount paid to each stream of a batch, in request order, from the amounts
 * `withdraw_many` returned. A stream without a returned amount gets null.
 */
export function batchPayouts(batch: StreamView[], amounts: bigint[]): Array<string | null> {
  return batch.map((_, index) => (amounts[index] === undefined ? null : amounts[index].toString()));
}
