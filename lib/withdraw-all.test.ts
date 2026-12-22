import { describe, expect, it } from "vitest";

import { formatTokenAmount } from "@/lib/format";
import { withdrawableStreams, withdrawableTotals } from "@/lib/withdraw-all";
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
