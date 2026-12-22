/* @vitest-environment jsdom */

// The withdrawal flow for tokens that do not use 7 decimals: typing, the Max
// shortcut and the base unit amount handed to the contract.

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-accrual", () => ({
  useAccrual: vi.fn(),
}));

vi.mock("@/lib/contract", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/contract")>();
  return {
    ...actual,
    withdraw: vi.fn(),
    withdrawAmount: vi.fn(),
    cancel: vi.fn(),
    confirmTransaction: vi.fn(),
  };
});

import { useAccrual } from "@/hooks/use-accrual";
import { withdraw, withdrawAmount } from "@/lib/contract";
import { clearTokenDecimalsCache, setCachedTokenDecimals } from "@/lib/token-decimals";
import type { StreamView } from "@/types/stream";

import { useStreamActions, type StreamActionsState } from "./use-stream-actions";

const WALLET = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const TOKEN_6 = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const TOKEN_0 = "CBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBD2KM";

function makeStream(token: string): StreamView {
  return {
    id: "1",
    sender: "GBBZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
    recipient: WALLET,
    token,
    totalAmount: "100000000",
    withdrawn: "0",
    vested: "0",
    withdrawable: "0",
    locked: "100000000",
    startTime: "1000",
    endTime: "1100",
    cliffTime: "1000",
    cancelled: false,
    status: "streaming",
    progress: 0,
  };
}

describe("useStreamActions with a non-7-decimal token", () => {
  let container: HTMLDivElement;
  let root: Root;
  let latest!: StreamActionsState;
  let stream: StreamView;

  function Probe() {
    latest = useStreamActions(stream, WALLET, vi.fn());
    return null;
  }

  async function mount(token: string, decimals: number, withdrawable: bigint) {
    stream = makeStream(token);
    setCachedTokenDecimals(token, decimals);
    vi.mocked(useAccrual).mockReturnValue({ vested: withdrawable, withdrawable });
    vi.mocked(withdraw).mockResolvedValue("hash-full");
    vi.mocked(withdrawAmount).mockResolvedValue("hash-partial");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<Probe />);
    });
  }

  async function type(value: string) {
    await act(async () => {
      latest.changeAmount(value);
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    clearTokenDecimalsCache();
  });

  describe("6 decimals", () => {
    // 2.5 tokens withdrawable.
    beforeEach(async () => {
      await mount(TOKEN_6, 6, 2_500_000n);
    });

    it("defaults the field to the withdrawable balance in 6 decimals", () => {
      expect(latest.amountInput).toBe("2.5");
    });

    it("accepts 6 fractional digits and rejects a 7th", async () => {
      await type("1.234567");
      expect(latest.amountError).toBeNull();

      await type("1.2345678");
      expect(latest.amountError).toBe("Amount cannot have more than 6 decimal places.");
    });

    it("rejects an amount above the balance, quoting it with 6 decimals", async () => {
      await type("2.500001");
      expect(latest.amountError).toBe("Amount exceeds withdrawable balance (2.5).");
    });

    it("fills Max with the balance and clears the error", async () => {
      await type("9");
      expect(latest.amountError).not.toBeNull();

      await act(async () => {
        latest.setMaxAmount();
      });
      expect(latest.amountInput).toBe("2.5");
      expect(latest.amountError).toBeNull();
    });

    it("submits a typed amount to the contract in base units", async () => {
      await type("1.5");
      await act(async () => {
        await latest.runWithdraw();
      });

      expect(withdrawAmount).toHaveBeenCalledWith(WALLET, 1n, 1_500_000n, expect.any(Function));
      expect(withdraw).not.toHaveBeenCalled();
    });

    it("uses the full-balance withdraw after Max", async () => {
      await type("1");
      await act(async () => {
        latest.setMaxAmount();
      });
      await act(async () => {
        await latest.runWithdraw();
      });

      expect(withdraw).toHaveBeenCalledWith(WALLET, 1n, expect.any(Function));
      expect(withdrawAmount).not.toHaveBeenCalled();
    });
  });

  describe("0 decimals", () => {
    // 42 whole units withdrawable.
    beforeEach(async () => {
      await mount(TOKEN_0, 0, 42n);
    });

    it("defaults the field to a whole number", () => {
      expect(latest.amountInput).toBe("42");
    });

    it("rejects any fractional digit", async () => {
      await type("1.5");
      expect(latest.amountError).toBe("Amount cannot have more than 0 decimal places.");
    });

    it("rejects an amount above the balance", async () => {
      await type("43");
      expect(latest.amountError).toBe("Amount exceeds withdrawable balance (42).");
    });

    it("submits a whole number as the same base unit amount", async () => {
      await type("10");
      await act(async () => {
        await latest.runWithdraw();
      });

      expect(withdrawAmount).toHaveBeenCalledWith(WALLET, 1n, 10n, expect.any(Function));
    });

    it("fills Max with the whole balance", async () => {
      await type("5");
      await act(async () => {
        latest.setMaxAmount();
      });
      expect(latest.amountInput).toBe("42");
    });
  });
});
