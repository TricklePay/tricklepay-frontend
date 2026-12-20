/* @vitest-environment jsdom */

import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAccountSummary } from "@/lib/api";
import type { AccountSummary } from "@/types/stream";

import { useAccountSummary } from "./use-account-summary";

vi.mock("@/lib/api", () => ({
  getAccountSummary: vi.fn(),
  isAbortError: (err: unknown) => err instanceof DOMException && err.name === "AbortError",
}));

const mockedGet = vi.mocked(getAccountSummary);
const summaryFor = (tag: string) => ({ tag }) as unknown as AccountSummary;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useAccountSummary", () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it("loads the summary for an address", async () => {
    mockedGet.mockResolvedValue(summaryFor("a"));
    const { result } = renderHook(() => useAccountSummary("GA"));

    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toEqual(summaryFor("a")));
    expect(mockedGet).toHaveBeenCalledWith("GA", { signal: expect.any(AbortSignal) });
  });

  it("stays null without an address and does not request", () => {
    const { result } = renderHook(() => useAccountSummary(null));

    expect(result.current).toBeNull();
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it("resets and reloads when the address changes", async () => {
    mockedGet.mockResolvedValueOnce(summaryFor("a")).mockResolvedValueOnce(summaryFor("b"));
    const { result, rerender } = renderHook(({ address }) => useAccountSummary(address), {
      initialProps: { address: "GA" },
    });
    await waitFor(() => expect(result.current).toEqual(summaryFor("a")));

    rerender({ address: "GB" });
    await waitFor(() => expect(result.current).toEqual(summaryFor("b")));
    expect(mockedGet).toHaveBeenLastCalledWith("GB", { signal: expect.any(AbortSignal) });
  });

  it("leaves the value null when the request fails", async () => {
    mockedGet.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useAccountSummary("GA"));

    await waitFor(() => expect(mockedGet).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current).toBeNull();
  });

  it("ignores an aborted request and a late result for an old address", async () => {
    const first = deferred<AccountSummary>();
    const second = deferred<AccountSummary>();
    mockedGet.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result, rerender } = renderHook(({ address }) => useAccountSummary(address), {
      initialProps: { address: "GA" },
    });

    rerender({ address: "GB" });
    await act(async () => {
      first.reject(new DOMException("aborted", "AbortError"));
    });
    await act(async () => {
      first.resolve(summaryFor("late-a"));
    });
    expect(result.current).toBeNull();

    await act(async () => {
      second.resolve(summaryFor("b"));
    });
    expect(result.current).toEqual(summaryFor("b"));
  });

  it("aborts the request on unmount", () => {
    mockedGet.mockReturnValue(new Promise(() => {}));
    const { unmount } = renderHook(() => useAccountSummary("GA"));
    const signal = mockedGet.mock.calls[0][1]?.signal as AbortSignal;

    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
