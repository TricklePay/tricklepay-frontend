import type { Metadata } from "next";
import Link from "next/link";
import type { JSX } from "react";

import { CreateForm } from "@/components/create-form";

export const metadata: Metadata = {
  title: "New stream",
};

export default function CreatePage(): JSX.Element {
  return (
    <main id="main-content" className="mx-auto max-w-lg px-6 py-10">
      <h1 className="mb-6 text-xl font-semibold">New stream</h1>
      <CreateForm />
      <p className="mt-6 text-sm text-neutral-500">
        Paying several people?{" "}
        <Link href="/create/bulk" className="text-neutral-300 underline hover:text-neutral-100">
          Create several streams from a CSV file
        </Link>
        .
      </p>
    </main>
  );
}
