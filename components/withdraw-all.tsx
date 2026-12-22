"use client";

import { type JSX, useRef, useState } from "react";

import { useFormNavigationWarning } from "@/hooks/use-form-navigation-warning";
import { TransactionTimeoutError, withdraw, withdrawMany } from "@/lib/contract";
import { TX_FAILED_WITHDRAW_MESSAGE } from "@/lib/contract-messages";
import { formatTokenAmount } from "@/lib/format";
import { batchPayouts, withdrawableStreams, withdrawableTotals, withdrawBatches } from "@/lib/withdraw-all";
import type { StreamView } from "@/types/stream";

type Outcome =
  | { state: "queued" | "running" | "skipped" }
  | { state: "done"; paid?: string }
  | { state: "failed"; message: string; timedOut?: boolean };

const buttonClass =
  "inline-flex items-center justify-center min-h-[44px] rounded border border-neutral-700 px-3 py-2 text-xs text-neutral-300 hover:border-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:opacity-40";

/**
 * Queues the streams with something available and pays them out in batches of
 * at most 20 per transaction (only one invocation can be in flight). Each
 * transaction still goes through the wallet's signing prompt, and the queue can
 * be cancelled between batches. If a batch fails, its streams are withdrawn one
 * at a time instead.
 */
export function WithdrawAll({
  streams,
  walletAddress,
  onComplete,
}: {
  streams: StreamView[];
  walletAddress: string;
  onComplete: () => void;
}): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [queue, setQueue] = useState<StreamView[]>([]);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const cancelRequested = useRef(false);

  // Only while the queue runs: the listener is removed once it ends or is cancelled.
  useFormNavigationWarning(running, "Withdrawals are still running. Leaving this page stops the rest of the queue.");

  const available = withdrawableStreams(streams, walletAddress);
  // Keep showing the queue after it ran, since the refreshed list will drop its streams.
  const listed = running || Object.keys(outcomes).length > 0 ? queue : available;
  if (!open && available.length === 0) return null;

  const begin = () => {
    setQueue(available);
    setOutcomes(Object.fromEntries(available.map((s) => [s.id, { state: "queued" } as Outcome])));
    setOpen(true);
  };

  const run = async (targets: StreamView[]) => {
    if (running) return;
    cancelRequested.current = false;
    setRunning(true);
    const failureMessage = (err: unknown) =>
      err instanceof TransactionTimeoutError
        ? "Confirmation timed out. Check the stream before retrying."
        : err instanceof Error
          ? err.message
          : TX_FAILED_WITHDRAW_MESSAGE;

    for (const batch of withdrawBatches(targets)) {
      if (cancelRequested.current) {
        setOutcomes((prev) => ({
          ...prev,
          ...Object.fromEntries(batch.map((s) => [s.id, { state: "skipped" } as Outcome])),
        }));
        continue;
      }
      setOutcomes((prev) => ({
        ...prev,
        ...Object.fromEntries(batch.map((s) => [s.id, { state: "running" } as Outcome])),
      }));

      let unpaid = batch;
      try {
        const { amounts } = await withdrawMany(
          walletAddress,
          batch.map((s) => BigInt(s.id)),
        );
        const paid = batchPayouts(batch, amounts);
        setOutcomes((prev) => ({
          ...prev,
          ...Object.fromEntries(
            batch.map((s, i) => [s.id, { state: "done", paid: paid[i] ?? undefined } as Outcome]),
          ),
        }));
        unpaid = [];
      } catch (err) {
        // A timed-out batch may still land, so it is not paid again one by one.
        if (err instanceof TransactionTimeoutError) {
          const message = failureMessage(err);
          setOutcomes((prev) => ({
            ...prev,
            ...Object.fromEntries(
              batch.map((s) => [s.id, { state: "failed", message, timedOut: true } as Outcome]),
            ),
          }));
          unpaid = [];
        }
      }

      // Fall back to single withdrawals for the streams the batch did not pay.
      for (const stream of unpaid) {
        if (cancelRequested.current) {
          setOutcomes((prev) => ({ ...prev, [stream.id]: { state: "skipped" } }));
          continue;
        }
        setOutcomes((prev) => ({ ...prev, [stream.id]: { state: "running" } }));
        try {
          await withdraw(walletAddress, BigInt(stream.id));
          setOutcomes((prev) => ({ ...prev, [stream.id]: { state: "done" } }));
        } catch (err) {
          setOutcomes((prev) => ({
            ...prev,
            [stream.id]: {
              state: "failed",
              message: failureMessage(err),
              timedOut: err instanceof TransactionTimeoutError,
            },
          }));
        }
      }
    }
    setRunning(false);
    onComplete();
  };

  const start = () => run(queue);

  // Queues only the failed streams that still have something to withdraw. A
  // stream whose confirmation timed out may have gone through, so the user is
  // asked to check it before it is queued again.
  const retry = async () => {
    const stillAvailable = new Set(available.map((s) => s.id));
    let targets = queue.filter((s) => outcomes[s.id]?.state === "failed" && stillAvailable.has(s.id));
    const timedOut = targets.filter((s) => {
      const outcome = outcomes[s.id];
      return outcome?.state === "failed" && outcome.timedOut;
    });
    if (
      timedOut.length > 0 &&
      !window.confirm(
        `Confirmation timed out for ${timedOut.map((s) => `#${s.id}`).join(", ")}. Check the stream before retrying. Retry anyway?`,
      )
    ) {
      targets = targets.filter((s) => !timedOut.includes(s));
    }
    if (targets.length === 0) return;
    setOutcomes((prev) => ({
      ...prev,
      ...Object.fromEntries(targets.map((s) => [s.id, { state: "queued" } as Outcome])),
    }));
    await run(targets);
  };

  const finished = !running && Object.values(outcomes).some((o) => o.state !== "queued");
  const failedCount = Object.values(outcomes).filter((o) => o.state === "failed").length;

  return (
    <section aria-label="Withdraw from several streams" className="mb-6">
      {!open ? (
        <button type="button" onClick={begin} className={buttonClass}>
          Withdraw all available ({available.length})
        </button>
      ) : (
        <div className="rounded border border-neutral-800 p-3 text-xs text-neutral-300">
          <p className="mb-2">
            {listed.length} {listed.length === 1 ? "stream" : "streams"}, total{" "}
            <span className="font-medium tabular-nums text-neutral-100">
              {withdrawableTotals(listed).join(" + ")}
            </span>
            . Streams are withdrawn in batches of up to 20; you will be asked to sign each batch.
          </p>
          <ul className="mb-3 space-y-1">
            {listed.map((stream) => {
              const outcome = outcomes[stream.id];
              return (
                <li key={stream.id} className="flex flex-wrap gap-2">
                  <span className="font-mono">#{stream.id}</span>
                  <span className="tabular-nums">{formatTokenAmount(stream.withdrawable, stream.token)}</span>
                  <span role="status" className="text-neutral-500">
                    {outcome?.state === "failed"
                      ? `Failed: ${outcome.message}`
                      : outcome?.state === "done" && outcome.paid !== undefined
                        ? `done (${formatTokenAmount(outcome.paid, stream.token)} paid)`
                        : (outcome?.state ?? "queued")}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex gap-2">
            {!finished && (
              <button type="button" onClick={start} disabled={running} className={buttonClass}>
                {running ? "Withdrawing..." : "Start"}
              </button>
            )}
            {running && (
              <button
                type="button"
                onClick={() => {
                  cancelRequested.current = true;
                }}
                className={buttonClass}
              >
                Cancel queue
              </button>
            )}
            {!running && failedCount > 0 && (
              <button type="button" onClick={retry} className={buttonClass}>
                Retry failed ({failedCount})
              </button>
            )}
            {!running && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setQueue([]);
                  setOutcomes({});
                }}
                className={buttonClass}
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
