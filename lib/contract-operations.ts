// Public write entry points for the stream contract (create, withdraw,
// withdraw_amount, cancel). Each funnels through invoke(); this module only
// maps application params to contract calls.

import { Address, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { Contract } from "@stellar/stellar-sdk";

import { invoke } from "@/lib/contract-invoke";
import { server } from "@/lib/contract-network";
import { buildAndPrepareTransaction } from "@/lib/contract-transaction";
import type { CreateStreamParams, CreateStreamsParams, TxStage } from "@/types/contract";

// Builds the create_stream contract call. Shared by the real invocation and
// the fee estimate so both simulate exactly the same operation.
function createStreamOperation(contract: Contract, params: CreateStreamParams): xdr.Operation {
  const ref = params.reference?.trim() ?? "";
  if (ref.length > 0) {
    if (new TextEncoder().encode(ref).length > 64) {
      throw new Error("Reference must be 64 bytes or fewer.");
    }
    return contract.call(
      "create_stream_with_reference",
      new Address(params.sender).toScVal(),
      new Address(params.recipient).toScVal(),
      new Address(params.token).toScVal(),
      nativeToScVal(params.totalAmount, { type: "i128" }),
      nativeToScVal(params.startTime, { type: "u64" }),
      nativeToScVal(params.endTime, { type: "u64" }),
      nativeToScVal(params.cliffTime, { type: "u64" }),
      nativeToScVal(ref, { type: "string" }),
    );
  }
  return contract.call(
    "create_stream",
    new Address(params.sender).toScVal(),
    new Address(params.recipient).toScVal(),
    new Address(params.token).toScVal(),
    nativeToScVal(params.totalAmount, { type: "i128" }),
    nativeToScVal(params.startTime, { type: "u64" }),
    nativeToScVal(params.endTime, { type: "u64" }),
    nativeToScVal(params.cliffTime, { type: "u64" }),
  );
}

// Builds the create_streams contract call. Each entry is the contract's
// StreamInput struct, which Soroban encodes as a map with its field names as
// symbol keys in alphabetical order.
function createStreamsOperation(contract: Contract, params: CreateStreamsParams): xdr.Operation {
  const entries = params.entries.map((entry) =>
    xdr.ScVal.scvMap([
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol("cliff_time"),
        val: nativeToScVal(entry.cliffTime, { type: "u64" }),
      }),
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol("end_time"),
        val: nativeToScVal(entry.endTime, { type: "u64" }),
      }),
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol("recipient"),
        val: new Address(entry.recipient).toScVal(),
      }),
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol("start_time"),
        val: nativeToScVal(entry.startTime, { type: "u64" }),
      }),
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol("total_amount"),
        val: nativeToScVal(entry.totalAmount, { type: "i128" }),
      }),
    ]),
  );
  return contract.call(
    "create_streams",
    new Address(params.sender).toScVal(),
    new Address(params.token).toScVal(),
    xdr.ScVal.scvVec(entries),
  );
}

/** Creates up to 20 streams from one sender and token in a single transaction. */
export async function createStreams(
  params: CreateStreamsParams,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  return invoke(params.sender, (contract) => createStreamsOperation(contract, params), onStageChange);
}

/** Best-effort fee estimate, in stroops, for one `create_streams` batch. Nothing is signed. */
export async function estimateCreateStreamsFee(params: CreateStreamsParams): Promise<bigint> {
  const prepared = await buildAndPrepareTransaction(server(), params.sender, (contract) =>
    createStreamsOperation(contract, params),
  );
  return BigInt(prepared.fee);
}

export async function createStream(
  params: CreateStreamParams,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  return invoke(params.sender, (contract) => createStreamOperation(contract, params), onStageChange);
}

/**
 * Best-effort estimate of the network fee for a create-stream transaction, in
 * stroops. Runs the same simulation prepareTransaction runs before signing —
 * which surfaces the Soroban resource footprint — so the cost can be shown on
 * the review step, before any wallet prompt appears. Nothing is signed or
 * submitted. Throws when the estimate cannot be produced (e.g. an unfunded
 * account or an unreachable RPC), so callers must treat it as optional.
 */
export async function estimateCreateStreamFee(params: CreateStreamParams): Promise<bigint> {
  const prepared = await buildAndPrepareTransaction(server(), params.sender, (contract) =>
    createStreamOperation(contract, params),
  );
  return BigInt(prepared.fee);
}

export async function withdraw(
  caller: string,
  streamId: bigint,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  return invoke(
    caller,
    (contract) => contract.call("withdraw", nativeToScVal(streamId, { type: "u64" })),
    onStageChange,
  );
}

/**
 * Withdraws a specific amount from a stream instead of the full vested balance.
 * Maps to the contract's `withdraw_amount(id, amount)` entry point.
 * `amount` is in base units of the stream's token.
 */
export async function withdrawAmount(
  caller: string,
  streamId: bigint,
  amount: bigint,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  return invoke(
    caller,
    (contract) =>
      contract.call(
        "withdraw_amount",
        nativeToScVal(streamId, { type: "u64" }),
        nativeToScVal(amount, { type: "i128" }),
      ),
    onStageChange,
  );
}

/**
 * Pays out several streams in one transaction. Maps to the contract's
 * `withdraw_many(ids)` entry point, which accepts at most 20 ids and returns
 * the amount paid for each, in request order. Resolves with the transaction
 * hash and those amounts (empty when the result cannot be read back).
 */
export async function withdrawMany(
  caller: string,
  streamIds: bigint[],
  onStageChange?: (stage: TxStage) => void,
): Promise<{ hash: string; amounts: bigint[] }> {
  const hash = await invoke(
    caller,
    (contract) =>
      contract.call(
        "withdraw_many",
        xdr.ScVal.scvVec(streamIds.map((id) => nativeToScVal(id, { type: "u64" }))),
      ),
    onStageChange,
  );
  const result = await server().getTransaction(hash);
  const amounts =
    result.status === rpc.Api.GetTransactionStatus.SUCCESS && result.returnValue
      ? (scValToNative(result.returnValue) as Array<bigint | number | string>).map((a) => BigInt(a))
      : [];
  return { hash, amounts };
}

/**
 * Withdraws a specific amount from a stream to another address, such as an
 * exchange account. Maps to the contract's `withdraw_to(id, destination, amount)`
 * entry point; the recipient still signs. `amount` is in base units.
 */
export async function withdrawTo(
  caller: string,
  streamId: bigint,
  destination: string,
  amount: bigint,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  return invoke(
    caller,
    (contract) =>
      contract.call(
        "withdraw_to",
        nativeToScVal(streamId, { type: "u64" }),
        new Address(destination).toScVal(),
        nativeToScVal(amount, { type: "i128" }),
      ),
    onStageChange,
  );
}

export async function cancel(
  caller: string,
  streamId: bigint,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  return invoke(
    caller,
    (contract) => contract.call("cancel", nativeToScVal(streamId, { type: "u64" })),
    onStageChange,
  );
}

export async function transferRecipient(
  caller: string,
  streamId: bigint,
  newRecipient: string,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  return invoke(
    caller,
    (contract) =>
      contract.call(
        "transfer_recipient",
        nativeToScVal(streamId, { type: "u64" }),
        new Address(newRecipient).toScVal(),
      ),
    onStageChange,
  );
}

function topupOperation(contract: Contract, streamId: bigint, amount: bigint): xdr.Operation {
  return contract.call(
    "topup_stream",
    nativeToScVal(streamId, { type: "u64" }),
    nativeToScVal(amount, { type: "i128" }),
  );
}

/**
 * Adds tokens to an active stream via `topup_stream(id, amount)`.
 */
export async function topupStream(
  caller: string,
  streamId: bigint,
  amount: bigint,
  onStageChange?: (stage: TxStage) => void,
): Promise<string> {
  if (amount <= 0n) {
    throw new Error("Top-up amount must be greater than zero.");
  }
  return invoke(caller, (contract) => topupOperation(contract, streamId, amount), onStageChange);
}

/**
 * Best-effort network fee estimate for `topup_stream`, in stroops.
 */
export async function estimateTopupFee(
  caller: string,
  streamId: bigint,
  amount: bigint,
): Promise<bigint> {
  const prepared = await buildAndPrepareTransaction(server(), caller, (contract) =>
    topupOperation(contract, streamId, amount),
  );
  return BigInt(prepared.fee);
}
