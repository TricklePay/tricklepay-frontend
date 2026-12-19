import { describe, expect, it } from "vitest";

import { buildWithdrawalTimeline, TIMELINE_DAYS } from "@/lib/withdrawal-timeline";
import type { StreamView } from "@/types/stream";

const WALLET = "GWALLET";
const NOW = 1_700_000_000n;
const HORIZON = NOW + BigInt(TIMELINE_DAYS * 24 * 60 * 60);

function stream(overrides: Partial<StreamView> & { start: bigint; cliff: bigint; end: bigint }): StreamView {
  const { start, cliff, end, ...rest } = overrides;
  return {
    id: "1",
    sender: "GSENDER",
    recipient: WALLET,
    token: "CTOKEN",
    totalAmount: "1000",
    withdrawn: "0",
    vested: "0",
    withdrawable: "0",
    locked: "1000",
    startTime: start.toString(),
    cliffTime: cliff.toString(),
    endTime: end.toString(),
    cancelled: false,
    status: "streaming",
    progress: 0,
    ...rest,
  };
}

describe("buildWithdrawalTimeline", () => {
  it("excludes a time exactly at now and includes one exactly at the horizon", () => {
    const atNow = stream({ id: "a", start: NOW - 100n, cliff: NOW - 100n, end: NOW });
    const atHorizon = stream({ id: "b", start: NOW - 100n, cliff: NOW - 100n, end: HORIZON });
    const pastHorizon = stream({ id: "c", start: NOW - 100n, cliff: NOW - 100n, end: HORIZON + 1n });

    const ids = buildWithdrawalTimeline([atNow, atHorizon, pastHorizon], WALLET, NOW).map((e) => e.streamId);
    expect(ids).toEqual(["b"]);
  });

  it("has no cliff entry when the cliff equals the start", () => {
    const entries = buildWithdrawalTimeline(
      [stream({ start: NOW + 10n, cliff: NOW + 10n, end: NOW + 100n })],
      WALLET,
      NOW,
    );
    expect(entries.map((e) => e.kind)).toEqual(["end"]);
  });

  it("ignores other recipients and finished statuses", () => {
    const base = { start: NOW - 10n, cliff: NOW - 10n, end: NOW + 100n };
    const entries = buildWithdrawalTimeline(
      [
        stream({ ...base, id: "other", recipient: "GOTHER" }),
        stream({ ...base, id: "done", status: "completed" }),
        stream({ ...base, id: "gone", status: "cancelled" }),
        stream({ ...base, id: "ok", status: "pending" }),
      ],
      WALLET,
      NOW,
    );
    expect(entries.map((e) => e.streamId)).toEqual(["ok"]);
  });

  it("sorts earliest first and projects the withdrawable amount", () => {
    const later = stream({ id: "later", start: NOW - 10n, cliff: NOW - 10n, end: NOW + 200n });
    const earlier = stream({ id: "earlier", start: NOW - 10n, cliff: NOW + 50n, end: NOW + 100n });

    const entries = buildWithdrawalTimeline([later, earlier], WALLET, NOW);
    expect(entries.map((e) => `${e.streamId}:${e.kind}`)).toEqual([
      "earlier:cliff",
      "earlier:end",
      "later:end",
    ]);
    // At its end a stream is fully vested, so everything not yet withdrawn is withdrawable.
    expect(entries[1].withdrawable).toBe(1000n);
    expect(entries[2].withdrawable).toBe(1000n);
  });
});
