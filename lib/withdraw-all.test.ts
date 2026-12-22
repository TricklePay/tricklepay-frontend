import { describe, expect, it } from "vitest";

import { formatTokenAmount } from "@/lib/format";
import {
  batchPayouts,
  MAX_WITHDRAW_BATCH,
  withdrawableStreams,
  withdrawableTotals,
  withdrawBatches,
} from "@/lib/withdraw-all";
import type { StreamView } from "@/types/stream";

const WALLET = "GWALLET";

function stream(overrides: Partial<StreamView>): StreamView {
  return {
    id: "1",
    sender: "GSENDER",
    recipient: WALLET,
    token: "CTOKENA",
    totalAmount: "1000",
    withdrawn: "0",
    vested: "0",
    withdrawable: "10",
    locked: "0",
    startTime: "0",
    cliffTime: "0",
    endTime: "100",
    cancelled: false,
    status: "streaming",
    progress: 0,
    ...overrides,
  };
}

describe("withdrawableStreams", () => {
  it("keeps only this wallet's streaming streams with something to withdraw", () => {
    const result = withdrawableStreams(
      [
        stream({ id: "ok" }),
        stream({ id: "other", recipient: "GOTHER" }),
        stream({ id: "pending", status: "pending" }),
        stream({ id: "done", status: "completed" }),
        stream({ id: "cancelled", status: "cancelled" }),
      ],
      WALLET,
    );
    expect(result.map((s) => s.id)).toEqual(["ok"]);
  });

  it("drops zero and invalid withdrawable amounts", () => {
    const result = withdrawableStreams(
      [
        stream({ id: "zero", withdrawable: "0" }),
        stream({ id: "bad", withdrawable: "not-a-number" }),
        stream({ id: "ok", withdrawable: "1" }),
      ],
      WALLET,
    );
    expect(result.map((s) => s.id)).toEqual(["ok"]);
  });

  it("returns an empty list for no streams", () => {
    expect(withdrawableStreams([], WALLET)).toEqual([]);
  });
});

describe("withdrawableTotals", () => {
  it("sums per token and formats each total", () => {
    const totals = withdrawableTotals([
      stream({ id: "1", token: "CTOKENA", withdrawable: "10" }),
      stream({ id: "2", token: "CTOKENA", withdrawable: "5" }),
      stream({ id: "3", token: "CTOKENB", withdrawable: "7" }),
    ]);
    expect(totals).toEqual([formatTokenAmount("15", "CTOKENA"), formatTokenAmount("7", "CTOKENB")]);
  });

  it("returns an empty list for no streams", () => {
    expect(withdrawableTotals([])).toEqual([]);
  });
});

describe("withdrawBatches", () => {
  const make = (count: number) => Array.from({ length: count }, (_, i) => stream({ id: String(i + 1) }));

  it("groups streams in batches of at most 20, keeping their order", () => {
    const batches = withdrawBatches(make(45));
    expect(MAX_WITHDRAW_BATCH).toBe(20);
    expect(batches.map((b) => b.length)).toEqual([20, 20, 5]);
    expect(batches.flat().map((s) => s.id)).toEqual(make(45).map((s) => s.id));
  });

  it("returns no batches for an empty queue and one batch for an exact fit", () => {
    expect(withdrawBatches([])).toEqual([]);
    expect(withdrawBatches(make(20))).toHaveLength(1);
  });
});

describe("batchPayouts", () => {
  it("maps each returned amount to its stream in request order", () => {
    const batch = [stream({ id: "1" }), stream({ id: "2" }), stream({ id: "3" })];
    expect(batchPayouts(batch, [10n, 0n, 7n])).toEqual(["10", "0", "7"]);
  });

  it("gives null to a stream without a returned amount", () => {
    const batch = [stream({ id: "1" }), stream({ id: "2" })];
    expect(batchPayouts(batch, [10n])).toEqual(["10", null]);
    expect(batchPayouts(batch, [])).toEqual([null, null]);
  });
});
