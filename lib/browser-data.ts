// Everything the app keeps in the browser has a key that starts with "trickle"
// ("trickle-theme", "tricklepay-...", "tricklepay:..."). See
// docs/persisted-client-state.md. Keys without that prefix are never touched.

export const STORED_DATA_PREFIX = "trickle";

/** What the "clear data" control tells the user it will remove. */
export const STORED_DATA_ITEMS = [
  "Theme choice",
  "Create stream form draft",
  "Remembered token",
  "Address labels",
  "Withdrawal notification settings",
  "Streams per page choice",
  "Wallet disconnect choice and short-lived page notes",
] as const;

/** Removes every key the app owns from local and session storage. */
export function clearBrowserData(): void {
  if (typeof window === "undefined") return;
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      for (let i = store.length - 1; i >= 0; i--) {
        const key = store.key(i);
        if (key !== null && key.startsWith(STORED_DATA_PREFIX)) store.removeItem(key);
      }
    } catch {
      // Storage can be unavailable (private mode); there is nothing to clear.
    }
  }
}
