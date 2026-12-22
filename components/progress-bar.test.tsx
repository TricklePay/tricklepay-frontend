import { describe, it, expect } from "vitest";

import { ProgressBar } from "./progress-bar";

describe("ProgressBar", () => {
  it("renders zero progress correctly", () => {
    const element = ProgressBar({ value: 0 });
    expect(element.props["aria-valuenow"]).toBe(0);
    const inner = element.props.children;
    expect(inner.props.style.width).toBe("0%");
  });

  it("renders full progress correctly", () => {
    const element = ProgressBar({ value: 10000 });
    expect(element.props["aria-valuenow"]).toBe(100);
    const inner = element.props.children;
    expect(inner.props.style.width).toBe("100%");
  });

  it("renders mid-stream progress width matching the reported value", () => {
    const element = ProgressBar({ value: 5000 });
    expect(element.props["aria-valuenow"]).toBe(50);
    const inner = element.props.children;
    expect(inner.props.style.width).toBe("50%");
  });

  it("clamps out-of-range values", () => {
    const negative = ProgressBar({ value: -500 });
    expect(negative.props["aria-valuenow"]).toBe(0);
    expect(negative.props.children.props.style.width).toBe("0%");

    const excessive = ProgressBar({ value: 15000 });
    expect(excessive.props["aria-valuenow"]).toBe(100);
    expect(excessive.props.children.props.style.width).toBe("100%");
  });

  it.each([
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
  ])("treats a non-finite value (%s) as zero", (_name, value) => {
    const element = ProgressBar({ value });
    expect(element.props["aria-valuenow"]).toBe(0);
    expect(element.props.children.props.style.width).toBe("0%");
  });

  it.each([
    ["NaN", Number.NaN, 0],
    ["Infinity", Number.POSITIVE_INFINITY, 0],
    ["negative", -500, 0],
    ["over 100%", 15000, 100],
    ["in range", 2500, 25],
  ])("places the cliff marker within the bar for a %s position", (_name, position, expected) => {
    const element = ProgressBar({ value: 5000, cliff: { position, label: "Cliff" } });
    const [bar, marker, cliffLabel] = element.props.children;
    expect(bar.props["aria-valuenow"]).toBe(50);
    expect(marker.props.style.left).toBe(`${expected}%`);
    expect(JSON.stringify(cliffLabel.props.style)).not.toContain("NaN");
  });

  it("always reports an integer aria-valuenow from 0 to 100", () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -1, 0, 1, 4999, 5001, 9999, 10000, 20000]) {
      const now = ProgressBar({ value }).props["aria-valuenow"];
      expect(Number.isInteger(now)).toBe(true);
      expect(now).toBeGreaterThanOrEqual(0);
      expect(now).toBeLessThanOrEqual(100);
    }
  });
});
