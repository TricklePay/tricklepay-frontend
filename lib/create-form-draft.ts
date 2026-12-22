import {
  readLocalStorage,
  removeLocalStorage,
  writeLocalStorage,
} from "@/lib/storage";
import type { FormDraft } from "@/types/form";

export const FORM_DRAFT_STORAGE_KEY = "tricklepay-create-form-draft";

export const EMPTY_FORM_DRAFT: FormDraft = {
  recipient: "",
  token: "",
  amount: "",
  start: "",
  end: "",
  cliff: "",
  durationAmount: "",
  durationUnit: "days",
};

/** Restores the create-stream form draft saved in localStorage, if any. */
export function readFormDraft(): FormDraft | null {
  try {
    const raw = readLocalStorage(FORM_DRAFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<FormDraft>;

    return {
      recipient: parsed.recipient ?? "",
      token: parsed.token ?? "",
      amount: parsed.amount ?? "",
      start: parsed.start ?? "",
      end: parsed.end ?? "",
      cliff: parsed.cliff ?? "",
      durationAmount: parsed.durationAmount ?? "",
      durationUnit: parsed.durationUnit ?? "days",
    };
  } catch {
    return null;
  }
}

export function writeFormDraft(values: FormDraft): void {
  try {
    writeLocalStorage(FORM_DRAFT_STORAGE_KEY, JSON.stringify(values));
  } catch {
    // Ignore serialization failures.
  }
}

export function clearFormDraft(): void {
  removeLocalStorage(FORM_DRAFT_STORAGE_KEY);
}
