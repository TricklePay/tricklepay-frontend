import Link from "next/link";
import type { JSX } from "react";

import { AddressWithLabel } from "@/components/address-label";
import { CopyButton } from "@/components/copy-button";
import { SelfStreamBadge } from "@/components/self-stream-badge";
import { StreamStatusBadge } from "@/components/stream-status-badge";
import { useTokenDecimals } from "@/hooks/use-token-decimals";
import { useTokensMetadata } from "@/hooks/use-token-metadata";
import { formatTokenAmount } from "@/lib/format";
import { formatRemaining } from "@/lib/schedule";
import { markNavigatingToStream } from "@/lib/scroll";
import { streamUrl } from "@/lib/stream-url";
import type { StreamView } from "@/types/stream";
import type { StreamSortOption } from "@/lib/stream-sort";

export function StreamTable({
  streams,
  emptyMessage = "No streams yet.",
  caption = "Streams",
  sort = "default",
  onSort,
}: {
  streams: StreamView[];
  emptyMessage?: string;
  /** Accessible name of the table, read by screen readers (for example "Incoming streams"). */
  caption?: string;
  sort?: StreamSortOption;
  onSort?: (sort: StreamSortOption) => void;
}): JSX.Element {
  useTokenDecimals(streams.map((stream) => stream.token));
  useTokensMetadata(streams.map((s) => s.token));
  return (
    /* Horizontal scroll on narrow viewports so columns never get crushed */
    <div className="overflow-x-auto rounded-lg border border-neutral-800">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-neutral-800 bg-neutral-900/60 text-left">
            <th
              scope="col"
              className="px-4 py-3 font-medium text-neutral-400"
            >
              #
            </th>
            <th
              scope="col"
              className="px-4 py-3 font-medium text-neutral-400"
              aria-sort={sort === "progress-most-complete" ? "descending" : sort === "progress-least-complete" ? "ascending" : "none"}
            >
              <button type="button" onClick={() => onSort?.(
                sort === "progress-most-complete" ? "progress-least-complete" : "progress-most-complete",
              )} className="hover:text-neutral-200">Status</button>
            </th>
            <th
              scope="col"
              className="px-4 py-3 font-medium text-neutral-400"
            >
              From
            </th>
            <th
              scope="col"
              className="px-4 py-3 font-medium text-neutral-400"
            >
              To
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-right font-medium text-neutral-400"
              aria-sort={sort === "amount-largest" ? "descending" : sort === "amount-smallest" ? "ascending" : "none"}
            >
              <button type="button" onClick={() => onSort?.(
                sort === "amount-largest" ? "amount-smallest" : "amount-largest",
              )} className="hover:text-neutral-200">Withdrawable</button>
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-right font-medium text-neutral-400"
              aria-sort={sort === "amount-largest" ? "descending" : sort === "amount-smallest" ? "ascending" : "none"}
            >
              <button type="button" onClick={() => onSort?.(
                sort === "amount-largest" ? "amount-smallest" : "amount-largest",
              )} className="hover:text-neutral-200">Total</button>
            </th>
            <th
              scope="col"
              className="px-4 py-3 font-medium text-neutral-400"
              aria-sort={sort === "end-soonest" ? "ascending" : sort === "end-latest" ? "descending" : "none"}
            >
              <button type="button" onClick={() => onSort?.(
                sort === "end-soonest" ? "end-latest" : "end-soonest",
              )} className="hover:text-neutral-200">Remaining</button>
            </th>
          </tr>
        </thead>
        <tbody>
          {streams.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-center text-sm text-neutral-500">
                {emptyMessage}
              </td>
            </tr>
          ) : streams.map((stream, idx) => (
            <tr
              key={stream.id}
              tabIndex={0}
              className={`border-b border-neutral-800/60 transition-colors last:border-b-0 hover:bg-neutral-800/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-1 focus-visible:ring-offset-neutral-900 ${
                idx % 2 === 0 ? "" : "bg-neutral-900/30"
              }`}
            >
              <td className="px-4 py-3">
                <span className="inline-flex items-center gap-1">
                  <Link
                    href={`/streams/${stream.id}`}
                    onClick={() => {
                      if (typeof window !== "undefined") {
                        markNavigatingToStream(window.location.search);
                      }
                    }}
                    className="inline-flex items-center min-h-[44px] min-w-[44px] font-mono text-neutral-300 hover:text-neutral-100 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 rounded"
                  >
                    #{stream.id}
                  </Link>
                  <CopyButton value={streamUrl(stream.id)} label={`link to stream #${stream.id}`} />
                </span>
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex items-center gap-2">
                  <StreamStatusBadge status={stream.status} />
                  <SelfStreamBadge stream={stream} />
                </span>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-neutral-300 truncate max-w-[100px]">
                <AddressWithLabel address={stream.sender} />
              </td>
              <td className="px-4 py-3 font-mono text-xs text-neutral-300 truncate max-w-[100px]">
                <AddressWithLabel address={stream.recipient} />
              </td>
              <td
                className="px-4 py-3 text-right tabular-nums text-neutral-100"
                title={stream.token}
              >
                {formatTokenAmount(stream.withdrawable, stream.token)}
              </td>
              <td
                className="px-4 py-3 text-right tabular-nums text-neutral-400"
                title={stream.token}
              >
                {formatTokenAmount(stream.totalAmount, stream.token)}
              </td>
              <td className="px-4 py-3 text-xs text-neutral-500">
                {formatRemaining(stream) ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
