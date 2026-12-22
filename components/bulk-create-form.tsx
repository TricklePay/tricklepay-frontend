"use client";

import { type JSX, useEffect, useMemo, useState } from "react";

import { TransactionProgress } from "@/components/transaction-progress";
import { useWallet } from "@/components/wallet-provider";
import {
  createStreams,
  estimateCreateStreamsFee,
  TransactionTimeoutError,
} from "@/lib/contract";
import { chunkEntries, parseBulkCsv, totalOfEntries } from "@/lib/bulk-streams";
import { formatAmount, formatTokenAmount, truncateAddress } from "@/lib/format";
import { DEFAULT_TOKEN_DECIMALS, getCachedTokenDecimals, readTokenDecimals } from "@/lib/token-decimals";
import { isValidContractAddress } from "@/lib/validation";
import type { FeeEstimate, TxStage } from "@/types/contract";

const PREVIEW_ROWS = 10;

const inputClass =
  "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm focus:border-neutral-500";

function feeText(fee: FeeEstimate): string {
  switch (fee.status) {
    case "ready":
      return `~${formatAmount(fee.stroops.toString())} XLM`;
    case "loading":
      return "Estimating…";
    case "unavailable":
      return "Could not estimate — you can still continue";
  }
}

/**
 * Creates several streams from a CSV (recipient, amount, start, end, cliff).
 * The rows are previewed with their errors, the total amount and fee estimate
 * are shown, and the rows are then sent in batches of 20 through
 * `create_streams`, each batch signed separately.
 */
export function BulkCreateForm(): JSX.Element {
  const wallet = useWallet();
  const [token, setToken] = useState("");
  const [csv, setCsv] = useState("");
  const [decimals, setDecimals] = useState(DEFAULT_TOKEN_DECIMALS);
  const [fee, setFee] = useState<FeeEstimate>({ status: "loading" });
  const [stage, setStage] = useState<TxStage | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const tokenValid = isValidContractAddress(token.trim());

  useEffect(() => {
    if (!tokenValid) return;
    const address = token.trim();
    setDecimals(getCachedTokenDecimals(address) ?? DEFAULT_TOKEN_DECIMALS);
    let cancelled = false;
    readTokenDecimals(address)
      .then((value) => {
        if (!cancelled) setDecimals(value);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, tokenValid]);

  const parsed = useMemo(() => (csv.trim() ? parseBulkCsv(csv, decimals) : null), [csv, decimals]);
  const entries = useMemo(() => parsed?.entries ?? [], [parsed]);
  const batches = useMemo(() => chunkEntries(entries), [entries]);
  const ready = tokenValid && parsed !== null && parsed.errors.length === 0 && entries.length > 0;
  const sender = wallet.address;

  // Best-effort estimate of the whole upload: one simulation per batch, summed.
  useEffect(() => {
    if (!ready || !sender) return;
    let cancelled = false;
    setFee({ status: "loading" });
    Promise.all(
      batches.map((batch) =>
        estimateCreateStreamsFee({ sender, token: token.trim(), entries: batch }),
      ),
    )
      .then((fees) => {
        if (!cancelled) setFee({ status: "ready", stroops: fees.reduce((a, b) => a + b, 0n) });
      })
      .catch(() => {
        if (!cancelled) setFee({ status: "unavailable" });
      });
    return () => {
      cancelled = true;
    };
  }, [ready, sender, batches, token]);

  if (!sender) {
    return <p className="text-sm text-neutral-400">Connect your wallet to create streams.</p>;
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setCsv(await file.text());
    setCompleted(0);
    setError(null);
  }

  async function submit() {
    if (!ready || submitting || !sender) return;
    setSubmitting(true);
    setError(null);
    try {
      // Resumes after the last batch that confirmed, so a retry never repeats one.
      for (let i = completed; i < batches.length; i++) {
        await createStreams({ sender, token: token.trim(), entries: batches[i] }, setStage);
        setCompleted(i + 1);
      }
    } catch (err) {
      setError(
        err instanceof TransactionTimeoutError
          ? "Confirmation timed out. Check your streams before retrying."
          : err instanceof Error
            ? err.message
            : "Could not create the streams.",
      );
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  }

  const total = totalOfEntries(entries);
  const done = ready && completed === batches.length;

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-400">Token contract (shared by every row)</span>
        <input
          type="text"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="C..."
          className={`${inputClass} font-mono`}
          aria-invalid={token.trim() !== "" && !tokenValid}
        />
        {token.trim() !== "" && !tokenValid && (
          <span className="text-red-400">Must be a valid C... contract address.</span>
        )}
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-400">CSV file: recipient, amount, start, end, cliff</span>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => void onFile(e.target.files?.[0])}
          className="text-xs text-neutral-300"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-neutral-400">Or paste the rows</span>
        <textarea
          value={csv}
          onChange={(e) => {
            setCsv(e.target.value);
            setCompleted(0);
            setError(null);
          }}
          rows={6}
          className={`${inputClass} font-mono text-xs`}
          placeholder="recipient,amount,start,end,cliff"
        />
      </label>

      {parsed && parsed.errors.length > 0 && (
        <ul role="alert" className="list-disc pl-5 text-sm text-red-400">
          {parsed.errors.map((e) => (
            <li key={`${e.line}-${e.message}`}>
              Row {e.line}: {e.message}
            </li>
          ))}
        </ul>
      )}

      {entries.length > 0 && (
        <section aria-label="Preview" className="text-xs text-neutral-300">
          <table className="w-full text-left">
            <thead className="text-neutral-500">
              <tr>
                <th className="py-1 pr-2">Recipient</th>
                <th className="py-1 pr-2">Amount</th>
                <th className="py-1">Cliff</th>
              </tr>
            </thead>
            <tbody>
              {entries.slice(0, PREVIEW_ROWS).map((entry, i) => (
                <tr key={`${entry.recipient}-${i}`}>
                  <td className="py-1 pr-2 font-mono">{truncateAddress(entry.recipient)}</td>
                  <td className="py-1 pr-2 tabular-nums">
                    {formatTokenAmount(entry.totalAmount.toString(), token.trim(), decimals)}
                  </td>
                  <td className="py-1">{entry.cliffTime === entry.startTime ? "none" : "yes"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {entries.length > PREVIEW_ROWS && (
            <p className="mt-1 text-neutral-500">…and {entries.length - PREVIEW_ROWS} more rows.</p>
          )}
        </section>
      )}

      {ready && (
        <dl className="grid grid-cols-2 gap-2 rounded border border-neutral-800 p-3 text-sm">
          <dt className="text-neutral-500">Streams</dt>
          <dd>
            {entries.length} in {batches.length} {batches.length === 1 ? "batch" : "batches"} of up to 20
          </dd>
          <dt className="text-neutral-500">Total amount</dt>
          <dd className="tabular-nums">{formatTokenAmount(total.toString(), token.trim(), decimals)}</dd>
          <dt className="text-neutral-500">Estimated network fee</dt>
          <dd>{feeText(fee)}</dd>
        </dl>
      )}

      <TransactionProgress stage={stage} />
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {completed > 0 && (
        <p role="status" className="text-sm text-neutral-300">
          {completed} of {batches.length} batches confirmed.
        </p>
      )}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={!ready || submitting || done}
        className="inline-flex items-center justify-center min-h-[44px] rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 disabled:opacity-50"
      >
        {submitting ? "Creating..." : completed > 0 && !done ? "Continue" : "Sign and create streams"}
      </button>
    </div>
  );
}
