// Parsing and validation for the bulk create page: a CSV of
// recipient, amount, start, end, cliff becomes validated stream entries that
// are sent in batches through the contract's `create_streams`.
//
// Pure and DOM-free so it can be tested headlessly.

import { isValidStellarAddress, parseAmount } from "@/lib/validation";
import type { StreamEntry } from "@/types/contract";

/** Most entries one `create_streams` call accepts. */
export const MAX_CREATE_BATCH = 20;

export interface BulkRowError {
  /** 1-based line number in the CSV text, counting the header. */
  line: number;
  message: string;
}

export interface BulkParseResult {
  entries: StreamEntry[];
  /** Original text of each valid entry's amount, for the preview. */
  amounts: string[];
  errors: BulkRowError[];
}

// Splits one CSV line into fields, honouring double-quoted fields and "" escapes.
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  fields.push(current.trim());
  return fields;
}

/** A time given as Unix seconds or an ISO date, as Unix seconds, or null when unreadable. */
export function parseBulkTime(value: string): bigint | null {
  const text = value.trim();
  if (/^[0-9]+$/.test(text)) return BigInt(text);
  const ms = Date.parse(text);
  return Number.isNaN(ms) || text === "" ? null : BigInt(Math.floor(ms / 1000));
}

/**
 * Parses the CSV text. A first line whose first field is "recipient" is a
 * header and is skipped. The cliff column may be empty or missing, meaning no
 * cliff (it equals the start). Every invalid row is reported by line number.
 */
export function parseBulkCsv(
  text: string,
  decimals: number,
  nowSeconds: bigint = BigInt(Math.floor(Date.now() / 1000)),
): BulkParseResult {
  const entries: StreamEntry[] = [];
  const amounts: string[] = [];
  const errors: BulkRowError[] = [];

  const lines = text.split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = index + 1;
    if (raw.trim() === "") return;
    const fields = splitCsvLine(raw);
    if (index === 0 && fields[0].toLowerCase() === "recipient") return;

    const [recipient = "", amount = "", startText = "", endText = "", cliffText = ""] = fields;
    const fail = (message: string) => errors.push({ line, message });

    if (!isValidStellarAddress(recipient)) return fail("Recipient must be a valid G... or C... address.");

    let total: bigint;
    try {
      total = parseAmount(amount, decimals);
    } catch (err) {
      return fail(err instanceof Error ? err.message : "Invalid amount.");
    }

    const start = parseBulkTime(startText);
    if (start === null) return fail("Start must be Unix seconds or a date.");
    const end = parseBulkTime(endText);
    if (end === null) return fail("End must be Unix seconds or a date.");
    if (end <= start) return fail("End must be after start.");
    if (end <= nowSeconds) return fail("End must be in the future.");

    let cliff = start;
    if (cliffText !== "") {
      const parsed = parseBulkTime(cliffText);
      if (parsed === null) return fail("Cliff must be Unix seconds or a date.");
      if (parsed < start || parsed > end) return fail("Cliff must fall between start and end.");
      cliff = parsed;
    }

    entries.push({ recipient, totalAmount: total, startTime: start, endTime: end, cliffTime: cliff });
    amounts.push(amount);
  });

  if (entries.length === 0 && errors.length === 0) {
    errors.push({ line: 1, message: "The file has no rows." });
  }
  return { entries, amounts, errors };
}

/** Splits entries into batches of at most `size`, keeping their order. */
export function chunkEntries(entries: StreamEntry[], size = MAX_CREATE_BATCH): StreamEntry[][] {
  const batches: StreamEntry[][] = [];
  for (let start = 0; start < entries.length; start += size) {
    batches.push(entries.slice(start, start + size));
  }
  return batches;
}

/** Sum of every entry's amount, in base units. */
export function totalOfEntries(entries: StreamEntry[]): bigint {
  return entries.reduce((sum, entry) => sum + entry.totalAmount, 0n);
}
