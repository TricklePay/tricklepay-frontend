// File names for downloaded exports. The date is read in one place, so tests
// can fix it with `vi.setSystemTime` or by passing `now`.

/** The UTC calendar date as YYYY-MM-DD. */
export function utcDateStamp(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** e.g. `tricklepay-incoming-streams-2026-11-22.csv`. */
export function streamsCsvFilename(role: string, now?: Date): string {
  return `tricklepay-${role.toLowerCase()}-streams-${utcDateStamp(now)}.csv`;
}
