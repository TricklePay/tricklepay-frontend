"use client";

import type { JSX } from "react";

interface TransferRecipientControlProps {
  addressInput: string;
  addressError: string | null;
  confirming: boolean;
  busy: boolean;
  transferring: boolean;
  onAddressChange: (value: string) => void;
  onRequestTransfer: () => void;
  onConfirm: () => void;
  onDismiss: () => void;
}

/**
 * Two-step recipient role transfer control for the current stream recipient.
 */
export function TransferRecipientControl({
  addressInput,
  addressError,
  confirming,
  busy,
  transferring,
  onAddressChange,
  onRequestTransfer,
  onConfirm,
  onDismiss,
}: TransferRecipientControlProps): JSX.Element {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
      <label
        htmlFor="transfer-recipient-input"
        className="block text-sm font-medium text-neutral-200"
      >
        Transfer recipient role
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="transfer-recipient-input"
          type="text"
          value={addressInput}
          disabled={busy || confirming}
          onChange={(e) => onAddressChange(e.target.value)}
          placeholder="New recipient address (G... or C...)"
          aria-invalid={addressError ? "true" : undefined}
          className="flex-1 rounded-md border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder-neutral-500 focus:border-neutral-400 focus:outline-none disabled:opacity-50"
        />
        {!confirming && (
          <button
            type="button"
            disabled={busy || !addressInput.trim() || Boolean(addressError)}
            onClick={onRequestTransfer}
            className="rounded-md border border-neutral-700 px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Transfer recipient
          </button>
        )}
      </div>
      {addressError && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {addressError}
        </p>
      )}
      {confirming && (
        <div
          role="dialog"
          aria-label="Confirm recipient transfer"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3"
        >
          <p className="text-sm text-amber-200">
            Transfer this stream&apos;s recipient role to{" "}
            <span className="font-mono">{addressInput.trim()}</span>? This cannot be undone.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onDismiss}
              className="rounded-md border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800 disabled:opacity-50"
            >
              Keep recipient
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-neutral-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {transferring ? "Transferring..." : "Confirm transfer"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
