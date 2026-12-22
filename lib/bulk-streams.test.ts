import { describe, expect, it } from "vitest";

import { chunkEntries, MAX_CREATE_BATCH, parseBulkCsv, totalOfEntries } from "./bulk-streams";

const RECIPIENT = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const NOW = 1_700_000_000n;

function row(overrides: Partial<Record<"recipient" | "amount" | "start" | "end" | "cliff", string>> = {}) {
  const f = { recipient: RECIPIENT, amount: "10", start: "1700000100", end: "1700001000", cliff: "", ...overrides };
  return `${f.recipient},${f.amount},${f.start},${f.end},${f.cliff}`;
}

describe("parseBulkCsv", () => {
  it("parses rows after a header and treats an empty cliff as no cliff", () => {
    const result = parseBulkCsv(`recipient,amount,start,end,cliff\n${row()}\n${row({ cliff: "1700000500" })}\n`, 7, NOW);

    expect(result.errors).toEqual([]);
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]).toEqual({
      recipient: RECIPIENT,
      totalAmount: 100_000_000n,
      startTime: 1_700_000_100n,
      endTime: 1_700_001_000n,
      cliffTime: 1_700_000_100n,
    });
    expect(result.entries[1].cliffTime).toBe(1_700_000_500n);
  });

  it("reports each bad row by line number and keeps the good ones", () => {
    const text = [
      row(),
      row({ recipient: "nope" }),
      row({ amount: "-1" }),
      row({ end: "1700000050" }),
      row({ cliff: "1800000000" }),
    ].join("\n");
    const result = parseBulkCsv(text, 7, NOW);

    expect(result.entries).toHaveLength(1);
    expect(result.errors.map((e) => e.line)).toEqual([2, 3, 4, 5]);
    expect(result.errors[0].message).toMatch(/Recipient/);
    expect(result.errors[2].message).toMatch(/End must be after start/);
    expect(result.errors[3].message).toMatch(/Cliff must fall between/);
  });

  it("rejects an end in the past and accepts ISO dates", () => {
    expect(parseBulkCsv(row({ start: "1600000000", end: "1600000100" }), 7, NOW).errors[0].message).toMatch(
      /future/,
    );
    const iso = parseBulkCsv(row({ start: "2030-01-01T00:00:00Z", end: "2030-02-01T00:00:00Z" }), 7, NOW);
    expect(iso.errors).toEqual([]);
    expect(iso.entries[0].startTime).toBe(1_893_456_000n);
  });

  it("reports an empty file", () => {
    expect(parseBulkCsv("recipient,amount,start,end,cliff\n", 7, NOW).errors[0].message).toMatch(/no rows/);
  });
});

describe("chunkEntries and totalOfEntries", () => {
  const entries = Array.from({ length: 45 }, (_, i) => ({
    recipient: RECIPIENT,
    totalAmount: BigInt(i + 1),
    startTime: 1n,
    endTime: 2n,
    cliffTime: 1n,
  }));

  it("sends rows in batches of 20", () => {
    expect(MAX_CREATE_BATCH).toBe(20);
    expect(chunkEntries(entries).map((b) => b.length)).toEqual([20, 20, 5]);
  });

  it("sums the amounts of every entry", () => {
    expect(totalOfEntries(entries)).toBe(1035n);
  });
});
