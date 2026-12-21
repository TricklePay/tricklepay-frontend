/* @vitest-environment jsdom */

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StreamView } from "@/types/stream";

import { WithdrawalTimeline } from "./withdrawal-timeline";

const NOW_SECONDS = 1_700_000_000;

vi.mock("@/hooks/use-now", () => ({ useNow: () => NOW_SECONDS * 1000 }));

const WALLET = "GWALLET";

function stream(id: string, cliff: number, end: number): StreamView {
  return {
    id,
    sender: "GSENDER",
    recipient: WALLET,
    token: "CTOKEN",
    totalAmount: "1000",
    withdrawn: "0",
    vested: "0",
    withdrawable: "0",
    locked: "1000",
    startTime: String(NOW_SECONDS - 10),
    cliffTime: String(cliff),
    endTime: String(end),
    cancelled: false,
    status: "streaming",
    progress: 0,
  };
}

describe("WithdrawalTimeline", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(streams: StreamView[]) {
    act(() => root.render(<WithdrawalTimeline streams={streams} walletAddress={WALLET} />));
  }

  it("renders nothing when there are no entries", () => {
    render([]);
    expect(container.innerHTML).toBe("");
  });

  it("renders one cliff entry with datetime and stream link", () => {
    const cliff = NOW_SECONDS + 100;
    render([stream("7", cliff, NOW_SECONDS + 10 ** 9)]);

    const time = container.querySelector("time");
    expect(time?.getAttribute("datetime")).toBe(new Date(cliff * 1000).toISOString());
    expect(container.querySelector("li")?.textContent).toContain("Cliff");
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/streams/7");
  });

  it("renders one end entry when the stream has no cliff", () => {
    const end = NOW_SECONDS + 200;
    render([stream("9", NOW_SECONDS - 10, end)]);

    expect(container.querySelectorAll("li")).toHaveLength(1);
    expect(container.querySelector("li")?.textContent).toContain("Ends");
    expect(container.querySelector("time")?.getAttribute("datetime")).toBe(new Date(end * 1000).toISOString());
  });

  it("shows the entry count in the summary", () => {
    render([stream("1", NOW_SECONDS + 100, NOW_SECONDS + 200), stream("2", NOW_SECONDS - 10, NOW_SECONDS + 300)]);
    expect(container.querySelector("summary")?.textContent).toContain("(3)");
  });
});
