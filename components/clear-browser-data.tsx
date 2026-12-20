"use client";

import { type JSX, useState } from "react";

import { clearBrowserData, STORED_DATA_ITEMS } from "@/lib/browser-data";

const buttonClass =
  "inline-flex items-center justify-center min-h-[44px] rounded border border-neutral-700 px-3 py-2 text-xs text-neutral-300 hover:border-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400";

/**
 * Removes everything TricklePay stores in this browser, for a shared computer.
 * Lists what will go and asks for confirmation first.
 */
export function ClearBrowserData(): JSX.Element {
  const [confirming, setConfirming] = useState(false);
  const [cleared, setCleared] = useState(false);

  if (confirming) {
    return (
      <div role="group" aria-label="Clear data stored in this browser" className="text-left">
        <p>This removes the following from this browser:</p>
        <ul className="my-2 list-disc pl-5">
          {STORED_DATA_ITEMS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              clearBrowserData();
              setConfirming(false);
              setCleared(true);
            }}
            className={buttonClass}
          >
            Remove data
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={buttonClass}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setCleared(false);
          setConfirming(true);
        }}
        className="min-h-[44px] text-neutral-400 underline hover:text-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
      >
        Clear data stored in this browser
      </button>
      {cleared && (
        <p role="status" className="text-neutral-400">
          Stored data removed. Reload the page to see the defaults.
        </p>
      )}
    </div>
  );
}
