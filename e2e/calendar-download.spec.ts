import { readFileSync } from "node:fs";

import { test, expect, type Page } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// The stream page's "Add to calendar" button: the .ics download for a stream
// with a cliff and for one without.

const now = Math.floor(Date.now() / 1000);

const icsUtc = (seconds: number) =>
  new Date(seconds * 1000)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

async function downloadIcs(page: Page, store: StreamStore): Promise<{ name: string; text: string }> {
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });
  await page.goto("/streams/1");
  await expect(page.getByRole("heading", { name: "Stream #1" })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Add to calendar" }).click(),
  ]);
  const path = await download.path();
  return { name: download.suggestedFilename(), text: readFileSync(path, "utf8") };
}

test.describe("calendar reminder download", () => {
  test("a stream with a cliff has a cliff and an end event", async ({ page }) => {
    const cliff = now + 3_600;
    const end = now + 86_400;
    const { name, text } = await downloadIcs(page, {
      streams: [
        streamingStream({
          id: "1",
          sender: TEST_ADDRESS,
          recipient: TEST_ADDRESS,
          startTime: String(now - 100),
          cliffTime: String(cliff),
          endTime: String(end),
        }),
      ],
    });

    expect(name).toBe("stream-1.ics");
    expect(text.startsWith("BEGIN:VCALENDAR")).toBe(true);
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(text).toContain("UID:tricklepay-stream-1-cliff@tricklepay");
    expect(text).toContain("UID:tricklepay-stream-1-end@tricklepay");
    expect(text).toContain(`DTSTART:${icsUtc(cliff)}`);
    expect(text).toContain(`DTSTART:${icsUtc(end)}`);
  });

  test("a stream without a cliff has only the end event", async ({ page }) => {
    const end = now + 86_400;
    const { name, text } = await downloadIcs(page, {
      streams: [
        streamingStream({
          id: "1",
          sender: TEST_ADDRESS,
          recipient: TEST_ADDRESS,
          startTime: String(now - 100),
          cliffTime: String(now - 100),
          endTime: String(end),
        }),
      ],
    });

    expect(name).toBe("stream-1.ics");
    expect(text.startsWith("BEGIN:VCALENDAR")).toBe(true);
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(text).toContain("UID:tricklepay-stream-1-end@tricklepay");
    expect(text).not.toContain("-cliff@tricklepay");
  });
});
