import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ADDRESS_LABELS_STORAGE_KEY } from "@/lib/address-labels";
import { FORM_DRAFT_STORAGE_KEY } from "@/lib/create-form-draft";
import { LAST_PRESET_STORAGE_KEY } from "@/lib/last-preset";
import { LAST_TOKEN_STORAGE_KEY } from "@/lib/last-token";
import { PAGE_SIZE_STORAGE_KEY } from "@/lib/page-size";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { notifyStorageKey } from "@/lib/withdrawal-notify";

// docs/persisted-client-state.md is the user-facing list of what the app writes
// to localStorage. Every key constant must appear in it.
const KEYS: Record<string, string> = {
  THEME_STORAGE_KEY,
  FORM_DRAFT_STORAGE_KEY,
  LAST_TOKEN_STORAGE_KEY,
  LAST_PRESET_STORAGE_KEY,
  ADDRESS_LABELS_STORAGE_KEY,
  PAGE_SIZE_STORAGE_KEY,
  // The per-stream withdrawal notification flag is "<prefix><stream id>".
  WITHDRAW_NOTIFY_PREFIX: notifyStorageKey(""),
};

describe("docs/persisted-client-state.md", () => {
  it("lists every local storage key", () => {
    const doc = readFileSync(join(process.cwd(), "docs", "persisted-client-state.md"), "utf8");
    const missing = Object.entries(KEYS)
      .filter(([, key]) => !doc.includes(key))
      .map(([name, key]) => `${name} (${key})`);

    expect(missing, `Not in docs/persisted-client-state.md: ${missing.join(", ")}`).toEqual([]);
  });
});
