/* @vitest-environment jsdom */

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StreamEventHistory } from "@/components/stream-event-history";
import type { StreamEvent } from "@/types/stream";

const TOKEN = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const HASH = "111111111111111111111111111111111111111111111111111111111111aaaa";

const EVENTS: StreamEvent[] = [
  {
    eventId: "0000000100000000-0001",
    kind: "created",
    streamId: "123",
    ledger: 1000,
    txHash: HASH,
    totalAmount: "100000000",
    closedAt: "1700000000",
  },
];

describe("StreamEventHistory copy button", () => {
  let container: HTMLDivElement;
  let root: Root;
  const writeText = vi.fn(async () => {});

  beforeEach(() => {
    writeText.mockClear();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("copies the full transaction hash and names the event kind", async () => {
    act(() => root.render(<StreamEventHistory events={EVENTS} token={TOKEN} />));

    const copy = container.querySelector('button[aria-label="Copy Created transaction hash"]');
    expect(copy).not.toBeNull();

    await act(async () => {
      (copy as HTMLButtonElement).click();
    });
    expect(writeText).toHaveBeenCalledWith(HASH);
  });
});
