/* @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { describe, expect, it } from "vitest";

import { useFocusSearchShortcut } from "./use-focus-search-shortcut";

function Harness() {
  const ref = useRef<HTMLInputElement>(null);
  useFocusSearchShortcut(ref);
  return (
    <>
      <input ref={ref} aria-label="search" />
      <input aria-label="other" />
      <button type="button">button</button>
    </>
  );
}

describe("useFocusSearchShortcut", () => {
  it("focuses the search when / is pressed and no field has focus", () => {
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole("button", { name: "button" }), { key: "/" });

    expect(document.activeElement).toBe(screen.getByLabelText("search"));
  });

  it("does nothing while typing in another input", () => {
    render(<Harness />);
    const other = screen.getByLabelText("other");
    other.focus();
    fireEvent.keyDown(other, { key: "/" });

    expect(document.activeElement).toBe(other);
  });
});
