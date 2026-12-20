// Local address book: names a user gives to counterparty addresses. Browser
// only (localStorage), never sent anywhere. See docs/persisted-client-state.md.

export const ADDRESS_LABELS_STORAGE_KEY = "tricklepay-address-labels";
export const ADDRESS_LABELS_CHANGED_EVENT = "tricklepay-address-labels-changed";
export const MAX_LABEL_LENGTH = 40;

export type AddressLabels = Record<string, string>;

export function readAddressLabels(): AddressLabels {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ADDRESS_LABELS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const labels: AddressLabels = {};
    for (const [address, label] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof label === "string" && label.trim()) {
        labels[address] = label.trim().slice(0, MAX_LABEL_LENGTH);
      }
    }
    return labels;
  } catch {
    return {};
  }
}

/** Saves a label for an address. An empty label removes it. */
export function setAddressLabel(address: string, label: string): void {
  if (typeof window === "undefined") return;
  const next = { ...readAddressLabels() };
  const trimmed = label.trim().slice(0, MAX_LABEL_LENGTH);
  if (trimmed) {
    next[address] = trimmed;
  } else {
    delete next[address];
  }
  try {
    window.localStorage.setItem(ADDRESS_LABELS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode, quota); the label is just not kept.
  }
  window.dispatchEvent(new Event(ADDRESS_LABELS_CHANGED_EVENT));
}

export function removeAddressLabel(address: string): void {
  setAddressLabel(address, "");
}

const STELLAR_ADDRESS = /^G[A-Z2-7]{55}$/;
const MAX_IMPORT_BYTES = 200_000;

/** The whole address book as pretty JSON, ready to save as a file. */
export function exportAddressLabels(): string {
  return JSON.stringify(readAddressLabels(), null, 2);
}

export type ImportResult = { ok: true; added: number } | { ok: false; error: string };

/**
 * Merges labels from a JSON file into the address book. The file is checked
 * in full first, so an invalid one leaves the book untouched.
 */
export function importAddressLabels(text: string): ImportResult {
  if (typeof window === "undefined") return { ok: false, error: "Not available here." };
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: "File is too large." };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "File is not valid JSON." };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Expected an object of address to label." };
  }
  const incoming: AddressLabels = {};
  for (const [address, label] of Object.entries(parsed as Record<string, unknown>)) {
    if (!STELLAR_ADDRESS.test(address)) {
      return { ok: false, error: `Not a Stellar address: ${address.slice(0, 20)}` };
    }
    if (typeof label !== "string" || !label.trim() || label.trim().length > MAX_LABEL_LENGTH) {
      return { ok: false, error: `Invalid label for ${address.slice(0, 8)}...` };
    }
    incoming[address] = label.trim();
  }
  const current = readAddressLabels();
  const added = Object.keys(incoming).filter((address) => !(address in current)).length;
  try {
    window.localStorage.setItem(
      ADDRESS_LABELS_STORAGE_KEY,
      JSON.stringify({ ...current, ...incoming }),
    );
  } catch {
    return { ok: false, error: "Could not save to browser storage." };
  }
  window.dispatchEvent(new Event(ADDRESS_LABELS_CHANGED_EVENT));
  return { ok: true, added };
}
