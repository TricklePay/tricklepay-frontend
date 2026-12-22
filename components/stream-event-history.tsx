import { useState, type JSX } from "react";

import { CopyButton } from "@/components/copy-button";
import { OUTLINE_BUTTON } from "@/lib/button-classes";
import { config } from "@/lib/config";
import { eventsToCsv } from "@/lib/csv";
import { downloadCsv } from "@/lib/csv-download";
import { txExplorerUrl } from "@/lib/explorer";
import { formatTime, formatTokenAmount, truncateAddress } from "@/lib/format";
import { DEFAULT_TOKEN_DECIMALS, getCachedTokenDecimals } from "@/lib/token-decimals";
import type { StreamEvent, StreamEventKind } from "@/types/stream";

const EVENT_LABELS: Record<StreamEventKind, string> = {
  created: "Created",
  withdrawn: "Withdrawn",
  cancelled: "Cancelled",
  topped_up: "Topped up",
  recipient_transferred: "Recipient transferred",
};

function formatEventAmounts(event: StreamEvent, streamToken: string): string | null {
  const token = event.token ?? streamToken;

  if (event.kind === "created") {
    if (event.totalAmount != null) {
      return formatTokenAmount(event.totalAmount, token);
    }
    return null;
  }

  if (event.kind === "withdrawn") {
    if (event.amount != null) {
      const base = formatTokenAmount(event.amount, token);
      if (event.destination && event.destination !== event.recipient) {
        return `${base} · Sent to ${event.destination}`;
      }
      return base;
    }
    return null;
  }

  if (event.kind === "topped_up") {
    const parts: string[] = [];
    if (event.amount != null) {
      parts.push(`+${formatTokenAmount(event.amount, token)}`);
    }
    const newTotal = event.newTotalAmount ?? event.totalAmount;
    if (newTotal != null) {
      parts.push(`New total ${formatTokenAmount(newTotal, token)}`);
    }
    return parts.length > 0 ? parts.join(" · ") : null;
  }

  if (event.kind === "recipient_transferred") {
    const fromAddr = event.oldRecipient ?? event.sender;
    const toAddr = event.newRecipient ?? event.recipient;
    const parts: string[] = [];
    if (fromAddr) parts.push(`From ${fromAddr}`);
    if (toAddr) parts.push(`To ${toAddr}`);
    return parts.length > 0 ? parts.join(" · ") : null;
  }

  const parts: string[] = [];
  if (event.recipientAmount != null) {
    parts.push(
      `${formatTokenAmount(event.recipientAmount, token)} claimable by recipient`,
    );
  }
  if (event.senderRefund != null) {
    parts.push(`${formatTokenAmount(event.senderRefund, token)} refunded to sender`);
  }
  if (parts.length === 0 && event.amount != null) {
    parts.push(formatTokenAmount(event.amount, token));
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export interface StreamEventHistoryProps {
  events: StreamEvent[];
  token: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  selectedKind?: StreamEventKind | "all";
  onKindChange?: (kind: StreamEventKind | "all") => void;
}

const KIND_OPTIONS: Array<{ value: StreamEventKind | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "created", label: "Created" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "cancelled", label: "Cancelled" },
];

/**
 * Renders the chronological event history of a stream (created, withdrawn,
 * cancelled, topped up, recipient transferred) with formatted amounts, timestamp/ledger, and an explorer link
 * to each transaction.
 */
export function StreamEventHistory({
  events,
  token,
  loading = false,
  error = null,
  onRetry,
  selectedKind,
  onKindChange,
}: StreamEventHistoryProps): JSX.Element {
  const [localKind, setLocalKind] = useState<StreamEventKind | "all">(() => {
    if (typeof window === "undefined") return "all";
    const param = new URLSearchParams(window.location.search).get("kind");
    return param === "created" || param === "withdrawn" || param === "cancelled" ? param : "all";
  });
  const activeKind = selectedKind ?? localKind;
  const setActiveKind = (next: StreamEventKind | "all") => {
    if (onKindChange) {
      onKindChange(next);
    } else {
      setLocalKind(next);
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "all") url.searchParams.delete("kind");
      else url.searchParams.set("kind", next);
      window.history.replaceState({}, "", url.toString());
    }
  };
  const visibleEvents =
    activeKind === "all" ? events : events.filter((event) => event.kind === activeKind);

  return (
    <section
      aria-labelledby="event-history-heading"
      className="mt-6 rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="event-history-heading" className="text-sm font-semibold text-neutral-200">
          Event history
        </h2>
        <div role="group" aria-label="Filter events by kind" className="flex flex-wrap gap-1.5">
          {KIND_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={activeKind === opt.value}
              onClick={() => setActiveKind(opt.value)}
              className={`rounded border px-2.5 py-1 text-xs transition-colors ${
                activeKind === opt.value
                  ? "border-neutral-400 bg-neutral-800 text-neutral-100"
                  : "border-neutral-700 text-neutral-400 hover:border-neutral-500 hover:text-neutral-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {!loading && !error && visibleEvents.length > 0 && (
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `stream-${visibleEvents[0].streamId}-events.csv`,
                eventsToCsv(visibleEvents, token, getCachedTokenDecimals(token) ?? DEFAULT_TOKEN_DECIMALS),
              )
            }
            className={`${OUTLINE_BUTTON} text-neutral-400 hover:border-neutral-500 hover:text-neutral-200`}
          >
            Export CSV
          </button>
        )}
      </div>

      {loading && (
        <p role="status" aria-live="polite" className="text-xs text-neutral-500">
          Loading event history…
        </p>
      )}

      {!loading && error && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className={`${OUTLINE_BUTTON} min-w-[44px] text-neutral-400 hover:border-neutral-500 hover:text-neutral-200`}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {!loading && !error && visibleEvents.length === 0 && (
        <p className="text-xs text-neutral-500">
          {events.length === 0
            ? "No events recorded for this stream yet."
            : `No ${activeKind} events recorded for this stream.`}
        </p>
      )}

      {!loading && !error && visibleEvents.length > 0 && (
        <ol className="divide-y divide-neutral-800/80 text-sm">
          {(() => {
            let cumulativeWithdrawn = 0n;
            return visibleEvents.map((event) => {
              const amountSummary = formatEventAmounts(event, token);
              const timeLabel = event.closedAt != null ? formatTime(event.closedAt) : null;
              let runningTotalLabel: string | null = null;
              if (event.kind === "withdrawn" && event.amount != null) {
                cumulativeWithdrawn += BigInt(event.amount);
                runningTotalLabel = formatTokenAmount(cumulativeWithdrawn.toString(), token);
              }

              return (
                <li
                  key={event.eventId}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-medium text-neutral-200">{EVENT_LABELS[event.kind]}</span>
                    {amountSummary && (
                      <span className="font-mono tabular-nums text-neutral-300">{amountSummary}</span>
                    )}
                    {runningTotalLabel && (
                      <span className="hidden font-mono text-xs tabular-nums text-neutral-400 sm:inline">
                        (Total: {runningTotalLabel})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3 text-xs text-neutral-500">
                    {timeLabel && <span>{timeLabel}</span>}
                    <span className="font-mono">Ledger #{event.ledger}</span>
                    <a
                      href={txExplorerUrl(event.txHash, config.network)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-neutral-400 underline hover:text-neutral-200"
                    >
                      {truncateAddress(event.txHash)}
                      <span className="sr-only">
                        {" "}
                        (view transaction on Stellar Expert, opens in a new tab)
                      </span>
                    </a>
                    <CopyButton
                      value={event.txHash}
                      label={`${EVENT_LABELS[event.kind]} transaction hash`}
                    />
                  </div>
                </li>
              );
            });
          })()}
        </ol>
      )}
    </section>
  );
}
