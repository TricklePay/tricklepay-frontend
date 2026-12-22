// Class names shared by the buttons across the app, so the 44px target size and
// the focus ring are defined in one place. Add colour and spacing per button.

/** Centred content with the 44px minimum height. */
export const BUTTON_BASE = "inline-flex items-center justify-center min-h-[44px]";

/** Keyboard focus ring. Add a ring offset where a button needs one. */
export const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400";

/** The small bordered secondary button. */
export const OUTLINE_BUTTON = `${BUTTON_BASE} rounded border border-neutral-700 px-3 py-2 text-xs`;
