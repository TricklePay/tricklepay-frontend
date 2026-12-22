/* @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadIcs } from "@/lib/calendar";
import { downloadBlob } from "@/lib/download";

describe("file downloads", () => {
  const createObjectURL = vi.fn<(obj: Blob | MediaSource) => string>(() => "blob:mock-url");
  const revokeObjectURL = vi.fn<(url: string) => void>();

  beforeEach(() => {
    // jsdom does not implement the object URL functions.
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true, writable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true, writable: true });
    vi.useFakeTimers();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("downloadBlob does not revoke the object URL synchronously", () => {
    downloadBlob("file.txt", new Blob(["a"]));

    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });

  it("downloadIcs does not revoke the object URL synchronously", () => {
    downloadIcs("stream-1.ics", "BEGIN:VCALENDAR");

    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });
});
