/* @vitest-environment jsdom */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { axeViolations } from "@/test/axe";
import type { StreamView } from "@/types/stream";

import { StreamCard } from "./stream-card";
import { StreamTable } from "./stream-table";

// The copy link control on the dashboard's stream cards and table rows (#919).

const stream: StreamView = {
  id: "123",
  sender: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  recipient: "GBBZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  token: "USDC",
  totalAmount: "1000",
  withdrawn: "0",
  vested: "0",
  withdrawable: "0",
  locked: "1000",
  startTime: "1600000000",
  endTime: String(Math.floor(Date.now() / 1000) + 3600),
  cliffTime: "0",
  cancelled: false,
  status: "streaming",
  progress: 0,
};

const expectedUrl = `${window.location.origin}/streams/123`;
const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([
  ["stream card", () => render(<StreamCard stream={stream} />)],
  ["stream table row", () => render(<StreamTable streams={[stream]} />)],
])("copy link on the %s", (_name, renderView) => {
  it("is a button of its own, not nested in the stream link", () => {
    renderView();
    const button = screen.getByRole("button", { name: "Copy link to stream #123" });
    expect(button.closest("a")).toBeNull();
  });

  it("copies the absolute stream URL", async () => {
    renderView();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link to stream #123" }));
    });
    expect(writeText).toHaveBeenCalledWith(expectedUrl);
  });

  it("can be reached and pressed from the keyboard", () => {
    renderView();
    const button = screen.getByRole("button", { name: "Copy link to stream #123" });
    // A native <button type="button"> is in the tab order and turns Enter and
    // Space into a click, so no extra key handling is needed.
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.tabIndex).toBe(0);
    button.focus();
    expect(document.activeElement).toBe(button);
  });

  it("announces the result to screen readers", async () => {
    renderView();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link to stream #123" }));
    });
    expect(screen.getByRole("status").textContent).toBe("Copied link to stream #123 to clipboard");
  });

  it("has no axe violations", async () => {
    const { container } = renderView();
    expect(await axeViolations(container)).toEqual([]);
  });
});
