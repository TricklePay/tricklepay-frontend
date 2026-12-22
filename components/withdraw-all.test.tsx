/* @vitest-environment jsdom */

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TX_FAILED_WITHDRAW_MESSAGE } from "@/lib/contract-messages";
import type { StreamView } from "@/types/stream";

const withdrawMock = vi.fn();

vi.mock("@/lib/contract", () => ({
  TransactionTimeoutError: class TransactionTimeoutError extends Error {},
  withdraw: (...args: unknown[]) => withdrawMock(...args),
}));

import { TransactionTimeoutError } from "@/lib/contract";

import { WithdrawAll } from "./withdraw-all";

const WALLET = "GWALLET";

function stream(id: string, withdrawable = "10"): StreamView {
  return {
    id,
    sender: "GSENDER",
    recipient: WALLET,
    token: "CTOKEN",
    totalAmount: "1000",
    withdrawn: "0",
    vested: "0",
    withdrawable,
    locked: "0",
    startTime: "0",
    cliffTime: "0",
    endTime: "100",
    cancelled: false,
    status: "streaming",
    progress: 0,
  };
}

describe("WithdrawAll", () => {
  let container: HTMLDivElement;
  let root: Root;
  const onComplete = vi.fn();

  beforeEach(() => {
    withdrawMock.mockReset();
    onComplete.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(streams: StreamView[]) {
    act(() =>
      root.render(<WithdrawAll streams={streams} walletAddress={WALLET} onComplete={onComplete} />),
    );
  }

  function button(prefix: string): HTMLButtonElement {
    const found = Array.from(container.querySelectorAll("button")).find((b) =>
      (b.textContent ?? "").startsWith(prefix),
    );
    if (!found) throw new Error(`no button "${prefix}"`);
    return found;
  }

  function statuses(): string[] {
    return Array.from(container.querySelectorAll("[role=status]")).map((el) => el.textContent ?? "");
  }

  async function begin() {
    act(() => button("Withdraw all available").click());
    await act(async () => {
      button("Start").click();
    });
  }

  it("renders nothing when no stream has anything to withdraw", () => {
    render([stream("1", "0")]);
    expect(container.innerHTML).toBe("");
  });

  it("completes the queue and calls onComplete", async () => {
    withdrawMock.mockResolvedValue(undefined);
    render([stream("1"), stream("2")]);
    await begin();

    expect(withdrawMock).toHaveBeenCalledTimes(2);
    expect(statuses()).toEqual(["done", "done"]);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("skips the remaining streams when the queue is cancelled", async () => {
    let release: () => void = () => {};
    withdrawMock.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    render([stream("1"), stream("2")]);

    act(() => button("Withdraw all available").click());
    await act(async () => {
      button("Start").click();
    });
    act(() => button("Cancel queue").click());
    await act(async () => {
      release();
    });

    expect(withdrawMock).toHaveBeenCalledTimes(1);
    expect(statuses()).toEqual(["done", "skipped"]);
  });

  it("shows the timeout message when confirmation times out", async () => {
    withdrawMock.mockRejectedValue(new TransactionTimeoutError("slow"));
    render([stream("1")]);
    await begin();
    expect(statuses()[0]).toBe("Failed: Confirmation timed out. Check the stream before retrying.");
  });

  it("shows the error message for a rejected transaction", async () => {
    withdrawMock.mockRejectedValue(new Error("User rejected"));
    render([stream("1")]);
    await begin();
    expect(statuses()[0]).toBe("Failed: User rejected");
  });

  it("falls back to the generic failure message for a non-Error rejection", async () => {
    withdrawMock.mockRejectedValue("nope");
    render([stream("1")]);
    await begin();
    expect(statuses()[0]).toBe(`Failed: ${TX_FAILED_WITHDRAW_MESSAGE}`);
  });
});
