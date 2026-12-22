import type { JSX } from "react";

import type { StreamView } from "@/types/stream";

/**
 * Marks a stream whose sender and recipient are the same address. Such a
 * stream is listed under both Incoming and Outgoing, and this explains why.
 * Renders nothing for any other stream.
 */
export function SelfStreamBadge({
  stream,
}: {
  stream: Pick<StreamView, "sender" | "recipient">;
}): JSX.Element | null {
  if (stream.sender !== stream.recipient) return null;

  return (
    <span
      role="img"
      aria-label="Self stream: sender and recipient are the same wallet"
      data-testid="self-stream-badge"
      className="inline-flex items-center rounded bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300 forced-colors:border forced-colors:border-[ButtonBorder]"
    >
      Self
    </span>
  );
}
