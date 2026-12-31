/* @vitest-environment jsdom */

import { useRouter } from "next/navigation";
import { act, type FormEvent } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/wallet-provider", () => ({
  useWallet: vi.fn(),
}));

vi.mock("@/hooks/use-network-guard", () => ({
  useNetworkGuard: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
}));

const { readTokenDecimalsMock, getCachedTokenDecimalsMock } = vi.hoisted(() => ({
  readTokenDecimalsMock: vi.fn(),
  getCachedTokenDecimalsMock: vi.fn(),
}));

vi.mock("@/lib/token-decimals", () => ({
  readTokenDecimals: readTokenDecimalsMock,
  getCachedTokenDecimals: getCachedTokenDecimalsMock,
  setCachedTokenDecimals: vi.fn(),
  clearTokenDecimalsCache: vi.fn(),
  DEFAULT_TOKEN_DECIMALS: 7,
}));

import { useWallet } from "@/components/wallet-provider";
import { useNetworkGuard } from "@/hooks/use-network-guard";
import { SCHEDULE_PRESETS } from "@/lib/schedule-presets";

import { useCreateStreamForm, type CreateStreamForm } from "./use-create-stream-form";

const SENDER = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const RECIPIENT = "GDJ4UNJKLYMFOWELVDQJC2PEVRGIDSU7HCNW6ULYWJIXZOD7HBNOHHVJ";
const TOKEN = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";

const DRAFT_STORAGE_KEY = "tricklepay-create-form-draft";
const PRESET_STORAGE_KEY = "tricklepay-last-preset";

// Node 25 exposes a built-in localStorage that doesn't support setItem /
// getItem / removeItem without --localstorage-file. Provide an in-memory
// substitute so the draft functions behave the same as in a real browser.
const store: Record<string, string> = {};

const storageMock = {
  getItem: vi.fn((key: string): string | null => store[key] ?? null),
  setItem: vi.fn((key: string, value: string) => {
    store[key] = value;
  }),
  removeItem: vi.fn((key: string) => {
    delete store[key];
  }),
  clear: vi.fn(() => {
    for (const key of Object.keys(store)) delete store[key];
  }),
  get length() {
    return Object.keys(store).length;
  },
  key: vi.fn((index: number): string | null => Object.keys(store)[index] ?? null),
};

function fakeSubmitEvent(): FormEvent {
  return { preventDefault: () => {} } as unknown as FormEvent;
}

describe("useCreateStreamForm", () => {
  let container: HTMLDivElement;
  let root: Root;
  let latest!: CreateStreamForm;

  function Probe() {
    latest = useCreateStreamForm();
    return null;
  }

  async function renderForm() {
    await act(async () => {
      root.render(<Probe />);
    });
  }

  beforeEach(() => {
    for (const key of Object.keys(store)) delete store[key];
    Object.defineProperty(window, "localStorage", {
      value: storageMock,
      writable: true,
      configurable: true,
    });

    vi.mocked(useWallet).mockReturnValue({
      address: SENDER,
      network: "testnet",
      connecting: false,
      error: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
    });
    vi.mocked(useNetworkGuard).mockReturnValue({
      mismatch: false,
      walletNetwork: "testnet",
      expectedNetwork: "testnet",
    });
    vi.mocked(useRouter).mockReturnValue({ push: vi.fn() } as unknown as ReturnType<
      typeof useRouter
    >);

    readTokenDecimalsMock.mockResolvedValue(7);
    getCachedTokenDecimalsMock.mockReturnValue(undefined);

    // The end time is validated against the clock; pin it before the fixed
    // dates the tests enter. Date.now only, so React's real timers keep running.
    vi.spyOn(Date, "now").mockReturnValue(new Date("2026-08-27T09:00").getTime());

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it("reports validation errors for bad input", async () => {
    await renderForm();

    // Empty form: every required field must be flagged and no review step shown.
    await act(async () => {
      await latest.handleSubmit(fakeSubmitEvent());
    });

    expect(latest.errors.recipient).toBe("Recipient address is required.");
    expect(latest.errors.token).toBe("Token contract id is required.");
    expect(latest.errors.amount).toBe("Amount is required.");
    expect(latest.errors.start).toBe("Start date is required.");
    expect(latest.errors.end).toBe("End date is required.");
    expect(latest.prepared).toBeNull();
  });

  it("reports a clean state for valid input", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("recipient", RECIPIENT);
    });
    await act(async () => {
      latest.setField("token", TOKEN);
    });
    await act(async () => {
      latest.setField("amount", "12.5");
    });
    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("end", "2026-08-27T12:00");
    });

    await act(async () => {
      await latest.handleSubmit(fakeSubmitEvent());
    });

    expect(latest.errors.recipient).toBeUndefined();
    expect(latest.errors.token).toBeUndefined();
    expect(latest.errors.amount).toBeUndefined();
    expect(latest.errors.start).toBeUndefined();
    expect(latest.errors.end).toBeUndefined();
    expect(latest.errors.cliff).toBeUndefined();
    // Validation passed: the hook holds the exact params confirm will submit.
    expect(latest.prepared).not.toBeNull();
    expect(latest.prepared).toMatchObject({ sender: SENDER, recipient: RECIPIENT, token: TOKEN });
  });

  it("round-trips amounts through the form and converts to base units", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("recipient", RECIPIENT);
    });
    await act(async () => {
      latest.setField("token", TOKEN);
    });
    await act(async () => {
      latest.setField("amount", "12.5");
    });
    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("end", "2026-08-27T12:00");
    });

    await act(async () => {
      await latest.handleSubmit(fakeSubmitEvent());
    });

    // A test asserts the displayed value matches what was entered
    expect(latest.values.amount).toBe("12.5");

    // A test asserts a decimal amount converts to the expected base units (7 decimals)
    expect(latest.prepared?.totalAmount).toBe(125000000n);
  });

  it("arms the beforeunload listener when a draft is restored", async () => {
    // Seed a draft so the form restores it on mount.
    store[DRAFT_STORAGE_KEY] = JSON.stringify({
      recipient: RECIPIENT,
      token: TOKEN,
      amount: "5",
      start: "",
      end: "",
      cliff: "",
    });

    const addSpy = vi.spyOn(window, "addEventListener");

    await renderForm();

    const beforeUnloadCalls = addSpy.mock.calls.filter(
      ([type]) => type === "beforeunload",
    );
    expect(beforeUnloadCalls.length).toBeGreaterThan(0);

    // The message should explain the draft is safe.
    const handler = beforeUnloadCalls[0][1] as (e: BeforeUnloadEvent) => void;
    const fakeEvent = { preventDefault: vi.fn(), returnValue: "" } as unknown as BeforeUnloadEvent;
    handler(fakeEvent);
    expect(fakeEvent.returnValue).toBe(
      "You have a restored draft. Your progress is saved and will be here when you return.",
    );

    addSpy.mockRestore();
  });

  it("sets the end time from the start when a duration is entered", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("durationAmount", "30");
    });

    // durationUnit defaults to "days".
    expect(latest.values.end).toBe("2026-09-26T10:00");
    expect(latest.errors.durationAmount).toBeUndefined();
  });

  it("recomputes the end time when the duration unit changes", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("durationAmount", "2");
    });
    await act(async () => {
      latest.setField("durationUnit", "weeks");
    });

    expect(latest.values.end).toBe("2026-09-10T10:00");
  });

  it("moves the end time with the start when a duration is already set", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("durationAmount", "1");
    });
    await act(async () => {
      latest.setField("durationUnit", "months");
    });
    expect(latest.values.end).toBe("2026-09-27T10:00");

    // Moving start re-applies the same duration rather than leaving end stale.
    await act(async () => {
      latest.setField("start", "2026-09-01T10:00");
    });
    expect(latest.values.end).toBe("2026-10-01T10:00");
  });

  it("updates the displayed duration when the end time is edited directly", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("end", "2026-08-29T10:00");
    });
    expect(latest.previewDuration).toBe("2d 0h");

    // Editing end directly afterwards does not touch what was typed into the
    // duration shortcut — it only ever drives end, never the other way.
    await act(async () => {
      latest.setField("end", "2026-09-03T16:00");
    });
    expect(latest.previewDuration).toBe("7d 6h");
  });

  it("shows an error for a duration that is not a positive whole number", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });

    await act(async () => {
      latest.setField("durationAmount", "abc");
    });
    expect(latest.errors.durationAmount).toBe("Duration must be a whole number (e.g. 30).");

    await act(async () => {
      latest.setField("durationAmount", "0");
    });
    expect(latest.errors.durationAmount).toBe("Duration must be greater than zero.");

    await act(async () => {
      latest.setField("durationAmount", "-5");
    });
    expect(latest.errors.durationAmount).toBe("Duration must be a whole number (e.g. 30).");

    await act(async () => {
      latest.setField("durationAmount", "2.5");
    });
    expect(latest.errors.durationAmount).toBe("Duration must be a whole number (e.g. 30).");
  });

  it("blocks submission on an invalid duration, even though it never reaches the transaction", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("recipient", RECIPIENT);
    });
    await act(async () => {
      latest.setField("token", TOKEN);
    });
    await act(async () => {
      latest.setField("amount", "12.5");
    });
    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("end", "2026-08-27T12:00");
    });
    await act(async () => {
      latest.setField("durationAmount", "0");
    });

    await act(async () => {
      await latest.handleSubmit(fakeSubmitEvent());
    });

    expect(latest.errors.durationAmount).toBe("Duration must be greater than zero.");
    expect(latest.prepared).toBeNull();
  });

  it("does not apply a duration before a start time is entered", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("durationAmount", "30");
    });

    expect(latest.values.end).toBe("");
  });

  it("does not prompt when the form is untouched and no draft exists", async () => {
    const addSpy = vi.spyOn(window, "addEventListener");

    await renderForm();

    const beforeUnloadCalls = addSpy.mock.calls.filter(
      ([type]) => type === "beforeunload",
    );
    expect(beforeUnloadCalls).toHaveLength(0);

    addSpy.mockRestore();
  });

  it("updates the displayed duration when the end time is edited", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("start", "2026-08-27T10:00");
    });
    await act(async () => {
      latest.setField("end", "2026-09-26T10:00");
    });

    expect(latest.values.durationAmount).toBe("30");
    expect(latest.values.durationUnit).toBe("days");

    await act(async () => {
      latest.setField("end", "2027-08-27T10:00");
    });

    expect(latest.values.durationAmount).toBe("1");
    expect(latest.values.durationUnit).toBe("years");
  });

  it.each(SCHEDULE_PRESETS.map((p) => [p.id] as const))(
    "preset %s leaves recipient, token and amount untouched",
    async (presetId) => {
      await renderForm();

      await act(async () => {
        latest.setField("recipient", RECIPIENT);
        latest.setField("token", TOKEN);
        latest.setField("amount", "50");
        latest.setField("start", "2026-08-27T10:00");
      });

      await act(async () => {
        latest.applyPreset(presetId);
      });

      expect(latest.values.recipient).toBe(RECIPIENT);
      expect(latest.values.token).toBe(TOKEN);
      expect(latest.values.amount).toBe("50");
      expect(latest.values.start).toBe("2026-08-27T10:00");
    },
  );

  it("applies schedule presets without touching recipient, token, or amount", async () => {
    await renderForm();

    await act(async () => {
      latest.setField("recipient", RECIPIENT);
      latest.setField("token", TOKEN);
      latest.setField("amount", "50");
      latest.setField("start", "2026-08-27T10:00");
    });

    await act(async () => {
      latest.applyPreset("one-year-three-month-cliff");
    });

    expect(latest.values.recipient).toBe(RECIPIENT);
    expect(latest.values.token).toBe(TOKEN);
    expect(latest.values.amount).toBe("50");
    expect(latest.values.start).toBe("2026-08-27T10:00");
    expect(latest.values.end).toBe("2027-08-27T10:00");
    expect(latest.values.cliff).toBe("2026-11-27T10:00");
    expect(latest.values.durationAmount).toBe("1");
    expect(latest.values.durationUnit).toBe("years");
  });

  describe("remembered schedule preset", () => {
    async function fillAndReview() {
      await act(async () => {
        latest.setField("recipient", RECIPIENT);
      });
      await act(async () => {
        latest.setField("token", TOKEN);
      });
      await act(async () => {
        latest.setField("amount", "50");
      });
      await act(async () => {
        await latest.handleSubmit(fakeSubmitEvent());
      });
    }

    it("remembers the preset once the form reaches review", async () => {
      await renderForm();

      await act(async () => {
        latest.setField("start", "2026-08-27T10:00");
      });
      await act(async () => {
        latest.applyPreset("one-year-three-month-cliff");
      });
      await fillAndReview();

      expect(latest.prepared).not.toBeNull();
      expect(store[PRESET_STORAGE_KEY]).toBe("one-year-three-month-cliff");
    });

    it("does not remember a preset whose schedule was edited by hand", async () => {
      await renderForm();

      await act(async () => {
        latest.setField("start", "2026-08-27T10:00");
      });
      await act(async () => {
        latest.applyPreset("one-year-three-month-cliff");
      });
      await act(async () => {
        latest.setField("cliff", "2026-09-27T10:00");
      });
      await fillAndReview();

      expect(latest.prepared).not.toBeNull();
      expect(store[PRESET_STORAGE_KEY]).toBeUndefined();
    });

    it("applies the remembered preset to a new form", async () => {
      store[PRESET_STORAGE_KEY] = "one-year-three-month-cliff";

      await renderForm();

      expect(latest.values.durationAmount).toBe("1");
      expect(latest.values.durationUnit).toBe("years");
      expect(latest.values.start).not.toBe("");
      expect(latest.values.end.slice(0, 4)).toBe(
        String(Number(latest.values.start.slice(0, 4)) + 1),
      );
      expect(latest.values.cliff).not.toBe("");
    });

    it("never overrides a stored draft", async () => {
      store[PRESET_STORAGE_KEY] = "one-year-three-month-cliff";
      store[DRAFT_STORAGE_KEY] = JSON.stringify({
        recipient: RECIPIENT,
        token: TOKEN,
        amount: "10",
        start: "2026-08-27T10:00",
        end: "2026-08-27T12:00",
        cliff: "",
        durationAmount: "",
        durationUnit: "days",
      });

      await renderForm();

      expect(latest.values.start).toBe("2026-08-27T10:00");
      expect(latest.values.end).toBe("2026-08-27T12:00");
      expect(latest.values.cliff).toBe("");
    });
  });

  describe("token decimals handling", () => {
    it("updates tokenDecimals and uses them when reading decimals succeeds", async () => {
      readTokenDecimalsMock.mockResolvedValueOnce(6);
      await renderForm();

      await act(async () => {
        latest.setField("recipient", RECIPIENT);
        latest.setField("token", "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC");
        latest.setField("amount", "10.123456");
        latest.setField("start", "2026-08-27T10:00");
        latest.setField("end", "2026-08-27T12:00");
      });

      expect(latest.tokenDecimals).toBe(6);
      expect(latest.decimalsNotice).toBeNull();

      await act(async () => {
        await latest.handleSubmit(fakeSubmitEvent());
      });

      expect(latest.errors.amount).toBeUndefined();
      expect(latest.prepared?.totalAmount).toBe(10_123_456n);
    });

    it("defaults to 7 decimals with a visible notice when reading token decimals fails", async () => {
      readTokenDecimalsMock.mockRejectedValueOnce(new Error("RPC failure"));
      await renderForm();

      await act(async () => {
        latest.setField("recipient", RECIPIENT);
        latest.setField("token", "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC");
        latest.setField("amount", "10.1234567");
        latest.setField("start", "2026-08-27T10:00");
        latest.setField("end", "2026-08-27T12:00");
      });

      expect(latest.tokenDecimals).toBe(7);
      expect(latest.decimalsNotice).toBe(
        "Could not read decimals from token contract. Defaulting to 7 decimals.",
      );

      await act(async () => {
        await latest.handleSubmit(fakeSubmitEvent());
      });

      expect(latest.errors.amount).toBeUndefined();
      expect(latest.prepared?.totalAmount).toBe(101_234_567n);
    });
  });
});

