/* @vitest-environment jsdom */

import { describe, expect, it } from "vitest";

import { streamUrl } from "./stream-url";

describe("streamUrl", () => {
  it("builds an absolute stream URL from the given origin", () => {
    expect(streamUrl("12", "https://app.example.com")).toBe("https://app.example.com/streams/12");
  });

  it("ignores a trailing slash on the origin", () => {
    expect(streamUrl("12", "https://app.example.com/")).toBe("https://app.example.com/streams/12");
  });

  it("uses the current page's origin by default", () => {
    expect(streamUrl("7")).toBe(`${window.location.origin}/streams/7`);
  });

  it("encodes the id", () => {
    expect(streamUrl("a b", "https://app.example.com")).toBe(
      "https://app.example.com/streams/a%20b",
    );
  });
});
