/* @vitest-environment jsdom */

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notifyStorageKey } from "@/lib/withdrawal-notify";
import type { StreamView } from "@/types/stream";

import { WithdrawalNotifyToggle } from "./withdrawal-notify-toggle";

const STREAM: StreamView = {
  id: "5",
  sender: "GSENDER",
  recipient: "GWALLET",
  token: "CTOKEN",
  totalAmount: "100000000",
  withdrawn: "0",
  vested: "0",
  withdrawable: "0",
  locked: "0",
  startTime: "0",
  cliffTime: "0",
  endTime: "100",
  cancelled: false,
  status: "streaming",
  progress: 0,
};

// Threshold is one whole token (7 decimals by default).
const ONE_TOKEN = 10_000_000n;

type NotificationStub = {
  permission: NotificationPermission;
  requestPermission: ReturnType<typeof vi.fn>;
};

function installNotification(permission: NotificationPermission): {
  ctor: ReturnType<typeof vi.fn>;
  stub: NotificationStub;
} {
  const ctor = vi.fn();
  const stub = ctor as unknown as NotificationStub;
  stub.permission = permission;
  stub.requestPermission = vi.fn(async () => permission);
  vi.stubGlobal("Notification", ctor);
  return { ctor, stub };
}

describe("WithdrawalNotifyToggle", () => {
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
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  function render(withdrawable: bigint) {
    act(() => root.render(<WithdrawalNotifyToggle stream={STREAM} withdrawable={withdrawable} />));
  }

  it("renders nothing in a browser without Notification", () => {
    vi.stubGlobal("Notification", undefined);
    render(0n);
    expect(container.innerHTML).toBe("");
  });

  it("does not request permission on mount", () => {
    const { stub } = installNotification("default");
    render(0n);
    expect(stub.requestPermission).not.toHaveBeenCalled();
    expect(container.querySelector("input[type=checkbox]")).not.toBeNull();
  });

  it("shows a blocked message when permission is denied", async () => {
    installNotification("denied");
    render(0n);
    const input = container.querySelector("input") as HTMLInputElement;
    await act(async () => {
      input.click();
    });
    expect(container.querySelector("[role=alert]")?.textContent).toContain("blocked");
    expect(input.checked).toBe(false);
  });

  it("raises one notification when the threshold is crossed", () => {
    const { ctor } = installNotification("granted");
    window.localStorage.setItem(notifyStorageKey(STREAM.id), "1");

    render(0n);
    expect(ctor).not.toHaveBeenCalled();

    render(ONE_TOKEN);
    expect(ctor).toHaveBeenCalledTimes(1);

    render(ONE_TOKEN * 2n);
    expect(ctor).toHaveBeenCalledTimes(1);
  });
});
