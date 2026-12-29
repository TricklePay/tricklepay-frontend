// Client-side sort over an already-loaded page of streams (the dashboard's
// sort control — see app/page.tsx). The backend orders a page deterministically
// (id descending) and this never re-requests it in a different order, so a
// sort here only reorders whatever page is currently on screen — loading more
// rows re-sorts the larger set from scratch, but a row the backend has not
// handed over yet cannot appear ahead of one that has.

import type { StreamView } from "@/types/stream";

export type StreamSortOption =
  | "default"
  | "end-soonest"
  | "end-latest"
  | "amount-largest"
  | "amount-smallest"
  | "progress-most-complete"
  | "progress-least-complete";

export const STREAM_SORT_OPTIONS: ReadonlyArray<{ value: StreamSortOption; label: string; note?: string }> = [
  { value: "default", label: "Default order" },
  { value: "end-soonest", label: "Ending soonest" },
  { value: "end-latest", label: "Ending latest" },
  { value: "amount-largest", label: "Amount: largest first" },
  { value: "amount-smallest", label: "Amount: smallest first" },
  {
    value: "progress-most-complete",
    label: "Progress: most complete first",
    note:
      "Cancelled streams sort last. When a stream is cancelled the contract sets " +
      "its total to the amount already vested, making its progress read as 100% — " +
      "that figure reflects how much vested before cancellation, not real completion.",
  },
  { value: "progress-least-complete", label: "Progress: least complete first" },
];

export function isStreamSortOption(value: string): value is StreamSortOption {
  return STREAM_SORT_OPTIONS.some((option) => option.value === value);
}

export function filterEndingSoon(streams: StreamView[], nowSeconds: number, days: number = 7): StreamView[] {
  const now = BigInt(Math.floor(nowSeconds));
  const deadline = now + BigInt(days * 24 * 60 * 60);
  return streams.filter((stream) => {
    if (stream.status !== "streaming" && stream.status !== "pending") return false;
    const end = BigInt(stream.endTime);
    return end >= now && end <= deadline;
  });
}

// Amounts are i128 base-unit strings: compared as BigInt, never Number(), so
// a value beyond Number.MAX_SAFE_INTEGER still orders correctly instead of
// silently losing precision.
function compareAmountDesc(a: StreamView, b: StreamView): number {
  const diff = BigInt(b.totalAmount) - BigInt(a.totalAmount);
  return diff > 0n ? 1 : diff < 0n ? -1 : 0;
}

function compareAmountAsc(a: StreamView, b: StreamView): number {
  return -compareAmountDesc(a, b);
}

// Unix-second strings: compared as BigInt for the same exactness, even
// though a real timestamp never approaches the range where Number() would
// actually lose precision — consistent with how amounts are compared.
function compareEndAsc(a: StreamView, b: StreamView): number {
  // "Ending soonest" is meaningful only for streams still running or pending.
  // Completed and cancelled streams have end times in the past, so they sort
  // after the active ones regardless of their end time.
  const aActive = a.status === "streaming" || a.status === "pending";
  const bActive = b.status === "streaming" || b.status === "pending";
  if (aActive !== bActive) return aActive ? -1 : 1;
  const diff = BigInt(a.endTime) - BigInt(b.endTime);
  return diff > 0n ? 1 : diff < 0n ? -1 : 0;
}

function compareEndDesc(a: StreamView, b: StreamView): number {
  return -compareEndAsc(a, b);
}

// Basis points (0–10000): a plain, safely-sized number, so a direct numeric
// comparison is exact.
function compareProgressDesc(a: StreamView, b: StreamView): number {
  // Cancelled streams always rank after non-cancelled ones. When a stream is
  // cancelled, the contract sets totalAmount to the already-vested amount,
  // so progress becomes 10 000 for every cancelled stream regardless of how
  // much actually vested — ranking them by that figure would place them above
  // streams that are genuinely near completion.
  const aCancelled = a.status === "cancelled";
  const bCancelled = b.status === "cancelled";
  if (aCancelled !== bCancelled) return aCancelled ? 1 : -1;
  return b.progress - a.progress;
}

/**
 * Returns a new array of `streams` ordered by `sort`. "default" returns the
 * streams in the order given (the backend's own id-descending order) rather
 * than reordering them. Every other option sorts only the streams passed in —
 * it does not fetch or know about any row not already loaded.
 */
export function sortStreams(streams: StreamView[], sort: StreamSortOption): StreamView[] {
  switch (sort) {
    case "end-soonest":
      return [...streams].sort(compareEndAsc);
    case "end-latest":
      return [...streams].sort(compareEndDesc);
    case "amount-largest":
      return [...streams].sort(compareAmountDesc);
    case "amount-smallest":
      return [...streams].sort(compareAmountAsc);
    case "progress-most-complete":
      return [...streams].sort(compareProgressDesc);
    case "progress-least-complete":
      return [...streams].sort((a, b) => -compareProgressDesc(a, b));
    case "default":
    default:
      return [...streams];
  }
}
