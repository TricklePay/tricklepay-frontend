import { describe, expect, it } from "vitest";

import { parseHumanAmount } from "@/lib/amount";
import { formatAmount } from "@/lib/format";

// Deterministic pseudo-random base-unit values (a small LCG over bigint), so
// the property below covers many magnitudes without flaky random failures.
function sampleValues(decimals: number): bigint[] {
  const base = 10n ** BigInt(decimals);
  const values = [
    0n,
    1n,
    base - 1n,
    base,
    base + 1n,
    // Trailing zeros in the fractional part, e.g. 1.5 and 12.500 at any scale.
    base + base / 2n,
    12n * base + base / 2n,
    // Large amounts, well beyond float precision.
    123_456_789_012_345_678_901_234_567_890n,
    999_999_999_999_999_999_999_999_999_999_999n,
  ];
  let state = 0x2545f4914f6cdd1dn + BigInt(decimals);
  for (let i = 0; i < 40; i += 1) {
    state = (state * 6364136223846793005n + 1442695040888963407n) % (1n << 128n);
    values.push(state % (base * 1_000_000n + 1n));
  }
  return values;
}

describe("parseHumanAmount / formatAmount round trip", () => {
  it("a formatted amount parses back to the same base units for 0 to 18 decimals", () => {
    for (let decimals = 0; decimals <= 18; decimals += 1) {
      for (const value of sampleValues(decimals)) {
        const shown = formatAmount(value.toString(), decimals);
        expect(
          parseHumanAmount(shown, decimals),
          `value=${value} decimals=${decimals} shown=${shown}`,
        ).toBe(value);
      }
    }
  });

  it("the smallest unit survives the round trip at every scale", () => {
    for (let decimals = 0; decimals <= 18; decimals += 1) {
      const shown = formatAmount("1", decimals);
      expect(parseHumanAmount(shown, decimals), `decimals=${decimals} shown=${shown}`).toBe(1n);
    }
  });

  it("trailing zeros are dropped for display but not lost in value", () => {
    for (let decimals = 1; decimals <= 18; decimals += 1) {
      const base = 10n ** BigInt(decimals);
      const oneAndAHalf = base + base / 2n;
      expect(formatAmount(oneAndAHalf.toString(), decimals)).toBe("1.5");
      expect(parseHumanAmount("1.500", decimals)).toBe(oneAndAHalf);
    }
  });
});
