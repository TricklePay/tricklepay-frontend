/* @vitest-environment jsdom */

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ADDRESS_LABELS_STORAGE_KEY, readAddressLabels, setAddressLabel } from "@/lib/address-labels";
import { truncateAddress } from "@/lib/format";

import { AddressWithLabel } from "./address-label";

const ADDRESS = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";

describe("AddressWithLabel", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    window.localStorage.clear();
  });

  function render(editable = false) {
    act(() => root.render(<AddressWithLabel address={ADDRESS} editable={editable} />));
  }

  function button(text: string): HTMLButtonElement {
    const found = Array.from(container.querySelectorAll("button")).find((b) => b.textContent === text);
    if (!found) throw new Error(`no button "${text}"`);
    return found;
  }

  function type(input: HTMLInputElement, value: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => {
      setter?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  it("shows the truncated address and the full address in the tooltip when there is no label", () => {
    render();
    expect(container.textContent).toBe(truncateAddress(ADDRESS));
    expect(container.querySelector("span[title]")?.getAttribute("title")).toBe(ADDRESS);
  });

  it("shows the label beside the truncated address", () => {
    setAddressLabel(ADDRESS, "Alice");
    render();
    expect(container.textContent).toContain("Alice");
    expect(container.textContent).toContain(`(${truncateAddress(ADDRESS)})`);
  });

  it("adds, edits and removes a label in editable mode", () => {
    render(true);

    act(() => button("Add label").click());
    type(container.querySelector("input") as HTMLInputElement, "Alice");
    act(() => button("Save").click());
    expect(readAddressLabels()[ADDRESS]).toBe("Alice");
    expect(container.textContent).toContain("Alice");

    act(() => button("Edit label").click());
    type(container.querySelector("input") as HTMLInputElement, "Bob");
    act(() => button("Save").click());
    expect(readAddressLabels()[ADDRESS]).toBe("Bob");

    act(() => button("Remove label").click());
    expect(readAddressLabels()[ADDRESS]).toBeUndefined();
    expect(container.textContent).not.toContain("Bob");
  });

  it("shows a label saved in another tab after a storage event", () => {
    render();
    expect(container.textContent).not.toContain("Carol");

    window.localStorage.setItem(ADDRESS_LABELS_STORAGE_KEY, JSON.stringify({ [ADDRESS]: "Carol" }));
    act(() => {
      window.dispatchEvent(new Event("storage"));
    });
    expect(container.textContent).toContain("Carol");
  });
});
