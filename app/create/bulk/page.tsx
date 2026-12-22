import type { Metadata } from "next";
import type { JSX } from "react";

import { BulkCreateForm } from "@/components/bulk-create-form";

export const metadata: Metadata = {
  title: "New streams from CSV",
};

export default function BulkCreatePage(): JSX.Element {
  return (
    <main id="main-content" className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="mb-2 text-xl font-semibold">New streams from CSV</h1>
      <p className="mb-6 text-sm text-neutral-400">
        One row per stream. Times are Unix seconds or dates; leave the cliff empty for none.
      </p>
      <BulkCreateForm />
    </main>
  );
}
