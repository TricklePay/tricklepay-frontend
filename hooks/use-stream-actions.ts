"use client";

import { useEffect, useRef, useState } from "react";

import { useAccrual } from "@/hooks/use-accrual";
import { parseHumanAmount, withdrawalAmountError } from "@/lib/amount";
import { cancel, transferRecipient, withdraw, withdrawAmount, withdrawTo, confirmTransaction, TransactionTimeoutError } from "@/lib/contract";
import {
  TX_CONFIRMATION_TIMED_OUT_AGAIN_MESSAGE,
  TX_CONFIRMATION_TIMED_OUT_SUBMITTED_MESSAGE,
  TX_FAILED_CANCEL_MESSAGE,
  TX_FAILED_CONFIRM_MESSAGE,
  TX_FAILED_WITHDRAW_MESSAGE,
} from "@/lib/contract-messages";
import { config } from "@/lib/config";
import { formatAmount } from "@/lib/format";
import { transferRecipientAddressError } from "@/lib/stream-actions";
import { DEFAULT_TOKEN_DECIMALS, getCachedTokenDecimals } from "@/lib/token-decimals";
import { withdrawDestinationError } from "@/lib/withdraw-destination";
import type { TxStage } from "@/types/contract";
import type { StreamView } from "@/types/stream";

// Parses a human decimal amount (e.g. "12.5") into base units for the given
// token precision. Returns null on invalid input; used only for the
// default-balance sync, where user-facing errors come from lib/amount's validators.
function parseAmount(human: string, decimals: number): bigint | null {
  try {
    return parseHumanAmount(human, decimals);
  } catch {
    return null;
  }
}

/** Everything StreamActions needs from useStreamActions. */
export interface StreamActionsState {
  withdrawable: bigint;
  nothingToWithdraw: boolean;
  busy: "withdraw" | "cancel" | "transfer" | null;
  stage: TxStage | null;
  timeoutHash: string | null;
  error: string | null;
  lastTxHash: string | null;
  amountInput: string;
  amountError: string | null;
  destinationInput: string;
  destinationError: string | null;
  confirmingCancel: boolean;
  transferInput: string;
  transferError: string | null;
  confirmingTransfer: boolean;
  changeDestination: (value: string) => void;
  changeAmount: (value: string) => void;
  blurAmount: () => void;
  setMaxAmount: () => void;
  changeTransferInput: (value: string) => void;
  openTransferConfirm: () => void;
  closeTransferConfirm: () => void;
  runWithdraw: () => Promise<void>;
  runCancel: () => Promise<void>;
  runTransfer: () => Promise<void>;
  recoverTimeout: () => Promise<void>;
  openCancelConfirm: () => void;
  closeCancelConfirm: () => void;
}

/**
 * Owns StreamActions' data handling: the live withdrawable balance, the
 * withdrawal amount field and its validation, the cancel confirmation step,
 * and the withdraw / cancel / timeout-recovery transactions.
 */
export function useStreamActions(
  stream: StreamView,
  walletAddress: string | null,
  onComplete: () => void,
): StreamActionsState {
  const [busy, setBusy] = useState<"withdraw" | "cancel" | "transfer" | null>(null);
  const [stage, setStage] = useState<TxStage | null>(null);
  const [timeoutHash, setTimeoutHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [destinationInput, setDestinationInput] = useState("");
  const [destinationError, setDestinationError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [transferInput, setTransferInput] = useState("");
  const [transferError, setTransferError] = useState<string | null>(null);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [lastTxHash, setLastTxHash] = useState<string | null>(null);
  const accrual = useAccrual(stream);
  const decimals = getCachedTokenDecimals(stream.token) ?? DEFAULT_TOKEN_DECIMALS;
  const previousAmountContextRef = useRef({ withdrawable: accrual.withdrawable, decimals });

  // Keep the amount input in sync with the live withdrawable balance so the
  // default is always "withdraw everything available" without the user having
  // to type anything. Only reset when the field is still showing the previous
  // default (i.e. has not been manually edited to something else).
  useEffect(() => {
    const currentDefault = formatAmount(accrual.withdrawable.toString(), decimals);
    const previous = previousAmountContextRef.current;
    setAmountInput((prev) => {
      // If the field is empty or already shows a stale default, update it.
      // If the user has typed a custom value, leave it alone.
      const prevParsed = parseAmount(prev, previous.decimals);
      const prevWasDefault =
        prev === "" || (prevParsed !== null && prevParsed === previous.withdrawable);
      return prevWasDefault ? currentDefault : prev;
    });
    previousAmountContextRef.current = { withdrawable: accrual.withdrawable, decimals };
  }, [accrual.withdrawable, decimals]);

  // Status alone is not enough: between start and cliff a stream is already
  // "streaming" while nothing has vested, and the contract rejects that
  // withdrawal with NothingToWithdraw. Gate on the amount itself so the button
  // never sends a transaction that is certain to revert.
  const nothingToWithdraw = accrual.withdrawable === 0n;

  function validateAmount(): bigint | null {
    const message = withdrawalAmountError(amountInput, accrual.withdrawable, decimals);
    if (message !== null) {
      setAmountError(message);
      return null;
    }
    setAmountError(null);
    return parseAmount(amountInput, decimals);
  }

  // Live inline validation as the user types. Transient states — empty field
  // and a trailing decimal point mid-entry — stay error-free so typing is not
  // nagged; the submit path revalidates the final value either way.
  function changeAmount(value: string) {
    setAmountInput(value);
    setAmountError(
      !value.trim() || value.trim().endsWith(".")
        ? null
        : withdrawalAmountError(value, accrual.withdrawable, decimals),
    );
  }

  function changeDestination(value: string) {
    setDestinationInput(value);
    setDestinationError(withdrawDestinationError(value, config.contractId));
  }

  function blurAmount() {
    if (amountInput.trim()) {
      setAmountError(withdrawalAmountError(amountInput, accrual.withdrawable, decimals));
    }
  }

  function setMaxAmount() {
    setAmountInput(formatAmount(accrual.withdrawable.toString(), decimals));
    setAmountError(null);
  }

  async function runWithdraw() {
    if (busy !== null || !walletAddress) return;
    const amount = validateAmount();
    if (amount === null) return;
    const destination = destinationInput.trim();
    const destinationMessage = withdrawDestinationError(destination, config.contractId);
    setDestinationError(destinationMessage);
    if (destinationMessage !== null) return;

    setBusy("withdraw");
    setStage("preparing");
    setError(null);
    setLastTxHash(null);
    try {
      const streamId = BigInt(stream.id);
      // Use the full-balance shortcut when the user hasn't changed the amount,
      // avoiding an unnecessary i128 argument on the common path.
      // A destination always goes through withdraw_to, which takes an amount.
      const hash = destination
        ? await withdrawTo(walletAddress, streamId, destination, amount, (s) => setStage(s))
        : amount === accrual.withdrawable
          ? await withdraw(walletAddress, streamId, (s) => setStage(s))
          : await withdrawAmount(walletAddress, streamId, amount, (s) => setStage(s));
      setLastTxHash(hash);
      setTimeoutHash(null);
      onComplete();
    } catch (err) {
      if (err instanceof TransactionTimeoutError) {
        setTimeoutHash(err.txHash);
        setError(TX_CONFIRMATION_TIMED_OUT_SUBMITTED_MESSAGE);
      } else {
        setError(err instanceof Error ? err.message : TX_FAILED_WITHDRAW_MESSAGE);
      }
    } finally {
      setBusy(null);
      setStage(null);
    }
  }

  async function runCancel() {
    if (busy !== null || !walletAddress) return;
    setBusy("cancel");
    setStage("preparing");
    setError(null);
    setLastTxHash(null);
    try {
      const hash = await cancel(walletAddress, BigInt(stream.id), (s) => setStage(s));
      setLastTxHash(hash);
      setTimeoutHash(null);
      onComplete();
    } catch (err) {
      if (err instanceof TransactionTimeoutError) {
        setTimeoutHash(err.txHash);
        setError(TX_CONFIRMATION_TIMED_OUT_SUBMITTED_MESSAGE);
      } else {
        setError(err instanceof Error ? err.message : TX_FAILED_CANCEL_MESSAGE);
      }
    } finally {
      setBusy(null);
      setStage(null);
      setConfirmingCancel(false);
    }
  }

  function changeTransferInput(value: string) {
    setTransferInput(value);
    setTransferError(value.trim() ? transferRecipientAddressError(value, stream) : null);
  }

  function openTransferConfirm() {
    const err = transferRecipientAddressError(transferInput, stream);
    setTransferError(err);
    if (!err) setConfirmingTransfer(true);
  }

  function closeTransferConfirm() {
    setConfirmingTransfer(false);
  }

  async function runTransfer() {
    if (busy !== null || !walletAddress) return;
    const err = transferRecipientAddressError(transferInput, stream);
    if (err) {
      setTransferError(err);
      setConfirmingTransfer(false);
      return;
    }
    setBusy("transfer");
    setStage("preparing");
    setError(null);
    setLastTxHash(null);
    try {
      const hash = await transferRecipient(
        walletAddress,
        BigInt(stream.id),
        transferInput.trim(),
        (s) => setStage(s),
      );
      setLastTxHash(hash);
      setTimeoutHash(null);
      setTransferInput("");
      setTransferError(null);
      onComplete();
    } catch (err) {
      if (err instanceof TransactionTimeoutError) {
        setTimeoutHash(err.txHash);
        setError(TX_CONFIRMATION_TIMED_OUT_SUBMITTED_MESSAGE);
      } else {
        setError(err instanceof Error ? err.message : "Failed to transfer recipient role.");
      }
    } finally {
      setBusy(null);
      setStage(null);
      setConfirmingTransfer(false);
    }
  }

  async function recoverTimeout() {
    if (!timeoutHash) return;
    setBusy("withdraw");
    setStage("confirming");
    setError(null);
    try {
      await confirmTransaction(timeoutHash, (s) => setStage(s));
      setLastTxHash(timeoutHash);
      setTimeoutHash(null);
      onComplete();
    } catch (err) {
      if (err instanceof TransactionTimeoutError) {
        setError(TX_CONFIRMATION_TIMED_OUT_AGAIN_MESSAGE);
      } else {
        setError(err instanceof Error ? err.message : TX_FAILED_CONFIRM_MESSAGE);
      }
    } finally {
      setBusy(null);
      setStage(null);
    }
  }

  return {
    withdrawable: accrual.withdrawable,
    nothingToWithdraw,
    busy,
    stage,
    timeoutHash,
    error,
    lastTxHash,
    amountInput,
    amountError,
    destinationInput,
    destinationError,
    confirmingCancel,
    transferInput,
    transferError,
    confirmingTransfer,
    changeDestination,
    changeAmount,
    blurAmount,
    setMaxAmount,
    changeTransferInput,
    openTransferConfirm,
    closeTransferConfirm,
    runWithdraw,
    runCancel,
    runTransfer,
    recoverTimeout,
    openCancelConfirm: () => setConfirmingCancel(true),
    closeCancelConfirm: () => setConfirmingCancel(false),
  };
}
