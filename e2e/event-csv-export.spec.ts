import { readFileSync } from "node:fs";

import { test, expect } from "@playwright/test";

import type { StreamEvent } from "../types/stream";

import { TOKEN_ID, stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// The event history's "Export CSV" download: file name, header row and one
// withdrawn row checked against the mocked event.

const HASH_CREATED = "1".repeat(64);
const HASH_WITHDRAWN = "2".repeat(64);

const EVENTS: StreamEvent[] = [
  {
    eventId: "0000000000000101-0000000001",
    kind: "created",
    streamId: "1",
    ledger: 101,
    txHash: HASH_CREATED,
    sender: TEST_ADDRESS,
    recipient: TEST_ADDRESS,
    token: TOKEN_ID,
    totalAmount: "1000000000",
    closedAt: "1700000000",
  },
  {
    eventId: "0000000000000102-0000000001",
    kind: "withdrawn",
    streamId: "1",
    ledger: 102,
    txHash: HASH_WITHDRAWN,
    recipient: TEST_ADDRESS,
    amount: "250000000",
    closedAt: "1700000100",
  },
];

test("downloads the event history as a CSV", async ({ page }) => {
  const store: StreamStore = {
    streams: [streamingStream({ id: "1", sender: TEST_ADDRESS, recipient: TEST_ADDRESS })],
    events: { "1": EVENTS },
  };
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });

  await page.goto("/streams/1");
  await expect(page.getByRole("heading", { name: "Stream #1" })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);

  expect(download.suggestedFilename()).toBe("stream-1-events.csv");

  const path = await download.path();
  const text = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  const lines = text.split("\r\n").filter(Boolean);

  expect(lines[0]).toBe(
    "Event ID,Kind,Stream ID,Ledger,Time (UTC),Transaction Hash,Token,Amount,Recipient Amount,Sender Refund",
  );
  expect(lines).toHaveLength(3);

  const cols = lines[2].split(",");
  expect(cols.slice(0, 4)).toEqual(["0000000000000102-0000000001", "withdrawn", "1", "102"]);
  // From the end, so a comma inside the formatted time cannot shift the checks.
  expect(cols.at(-5)).toBe(HASH_WITHDRAWN);
  expect(cols.at(-4)).toBe(TOKEN_ID);
  expect(parseFloat(cols.at(-3) as string)).toBe(25);
  expect(cols.at(-2)).toBe("");
  expect(cols.at(-1)).toBe("");
});
