import type { JSX } from "react";

import { config } from "@/lib/config";

/**
 * States that the app is serving fixture data (NEXT_PUBLIC_MOCK_API=true), so
 * the streams on screen are not mistaken for real ones. Renders nothing in a
 * real build.
 */
export function MockDataBanner(): JSX.Element | null {
  if (!config.mockApi) return null;

  return (
    <div
      role="note"
      data-testid="mock-data-banner"
      className="border-b border-amber-800/60 bg-amber-950/40 px-4 py-2 text-center text-sm text-amber-200"
    >
      Mock data is in use. The streams shown here are samples, not real ones.
    </div>
  );
}
