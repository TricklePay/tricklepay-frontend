"use client";

import { type ChangeEvent, type JSX, useRef, useState } from "react";

import { exportAddressLabels, importAddressLabels } from "@/lib/address-labels";

const smallButton =
  "rounded border border-neutral-700 px-2 py-0.5 font-sans text-[10px] text-neutral-400 hover:border-neutral-500 hover:text-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400";

/** Back up or restore the local address book as a JSON file. */
export function AddressBookControls(): JSX.Element {
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const download = () => {
    const blob = new Blob([exportAddressLabels()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement("a");
      link.href = url;
      link.download = "tricklepay-address-book.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const result = importAddressLabels(await file.text());
    setMessage(
      result.ok
        ? `Imported ${result.added} new ${result.added === 1 ? "label" : "labels"}.`
        : `Import failed: ${result.error}`,
    );
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span>Address book</span>
      <button type="button" onClick={download} className={smallButton}>
        Export
      </button>
      <button type="button" onClick={() => fileInput.current?.click()} className={smallButton}>
        Import
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        onChange={onFile}
        className="hidden"
        aria-label="Import address book file"
      />
      {message && <span role="status">{message}</span>}
    </div>
  );
}
