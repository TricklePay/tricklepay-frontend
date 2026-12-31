// Remembers the schedule preset from the last stream a user set up, so a user
// who keeps creating the same kind of stream (say, 1 year with a 3-month
// cliff) doesn't have to pick it again on every new form. Persisted in
// localStorage next to the remembered token; see docs/persisted-client-state.md.

import { SCHEDULE_PRESETS, type SchedulePreset } from "@/lib/schedule-presets";
import { readLocalStorage, removeLocalStorage, writeLocalStorage } from "@/lib/storage";

export const LAST_PRESET_STORAGE_KEY = "tricklepay-last-preset";

function findPreset(id: string): SchedulePreset | null {
  return SCHEDULE_PRESETS.find((preset) => preset.id === id) ?? null;
}

/**
 * Restores the preset remembered from the last stream. Returns null when
 * nothing is stored, storage is unavailable, or the stored id is not one of
 * the current presets (for example after a preset was renamed or removed).
 */
export function readLastPreset(): SchedulePreset | null {
  const raw = readLocalStorage(LAST_PRESET_STORAGE_KEY);
  return raw ? findPreset(raw) : null;
}

/** Remembers a preset for the next create form. Unknown ids are ignored. */
export function writeLastPreset(presetId: string): void {
  if (!findPreset(presetId)) {
    return;
  }

  writeLocalStorage(LAST_PRESET_STORAGE_KEY, presetId);
}

export function clearLastPreset(): void {
  removeLocalStorage(LAST_PRESET_STORAGE_KEY);
}
