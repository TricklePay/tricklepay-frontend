import { readFile } from "node:fs/promises";

import { test, expect, type Page } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

async function setupDashboard(page: Page, store: StreamStore, path = "/"): Promise<void> {
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });
  await page.goto(path);
}

function localDateTime(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join("T");
}

function incomingSection(page: Page) {
  return page.locator("section").filter({
    has: page.getByRole("heading", { name: "Incoming" }),
  });
}

test("exports the filtered and searched dashboard rows as CSV", async ({ page }) => {
  const store: StreamStore = {
    streams: [
      streamingStream({ id: "stream-cancel-match", recipient: TEST_ADDRESS, status: "cancelled" }),
      streamingStream({ id: "stream-cancel-other", recipient: TEST_ADDRESS, status: "cancelled" }),
      streamingStream({ id: "stream-active", recipient: TEST_ADDRESS, status: "streaming" }),
    ],
  };
  await setupDashboard(page, store);

  const incoming = incomingSection(page);
  await page.getByRole("button", { name: "Cancelled", exact: true }).click();
  await page.getByRole("searchbox", { name: /search by stream id/i }).fill("stream-cancel-match");
  await expect(incoming.getByRole("link")).toHaveCount(1);

  const downloadPromise = page.waitForEvent("download");
  await incoming.getByRole("button", { name: "Export loaded incoming streams as CSV" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/^tricklepay-incoming-streams-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await readFile(await download.path(), "utf8");
  expect(csv.replace(/^\uFEFF/, "").split("\r\n")[0]).toBe(
    "Stream ID,Status,Sender,Recipient,Token,Total Amount,Vested,Withdrawn,Withdrawable,Locked,Start Time (UTC),End Time (UTC),Cliff Time (UTC),Decimals,Token Symbol",
  );
  expect(csv).toContain("\r\nstream-cancel-match,cancelled,");
  expect(csv).not.toContain("stream-cancel-other");
  expect(csv).not.toContain("stream-active");
});

test("keeps the status filter in the URL and validates shared filter links", async ({ page }) => {
  const store: StreamStore = {
    streams: [
      streamingStream({ id: "streaming-row", recipient: TEST_ADDRESS, status: "streaming" }),
      streamingStream({ id: "cancelled-row", recipient: TEST_ADDRESS, status: "cancelled" }),
      streamingStream({ id: "completed-row", recipient: TEST_ADDRESS, status: "completed" }),
    ],
  };
  await setupDashboard(page, store);

  const incoming = incomingSection(page);
  await page.getByRole("button", { name: "Cancelled", exact: true }).click();
  await expect(page).toHaveURL(/filter=cancelled/);
  await expect(incoming.getByRole("link")).toHaveCount(1);
  await expect(incoming.getByRole("link", { name: /#cancelled-row/ })).toBeVisible();

  const sharedLinkPage = await page.context().newPage();
  await setupDashboard(sharedLinkPage, store, "/?filter=cancelled");
  await expect(sharedLinkPage.getByRole("button", { name: "Cancelled", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(incomingSection(sharedLinkPage).getByRole("link")).toHaveCount(1);
  await sharedLinkPage.close();

  const invalidFilterPage = await page.context().newPage();
  await setupDashboard(invalidFilterPage, store, "/?filter=not-a-status");
  await expect(invalidFilterPage.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(incomingSection(invalidFilterPage).getByRole("link")).toHaveCount(3);
});

test("sends and restores the selected streams-per-page value", async ({ page }) => {
  const store: StreamStore = {
    streams: Array.from({ length: 60 }, (_, index) =>
      streamingStream({ id: String(index + 1), recipient: TEST_ADDRESS }),
    ),
  };
  const incomingLimits: Array<string | null> = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/streams" && url.searchParams.get("recipient") === TEST_ADDRESS) {
      incomingLimits.push(url.searchParams.get("limit"));
    }
  });
  await setupDashboard(page, store);

  const incoming = incomingSection(page);
  const pageSize = page.getByRole("combobox", { name: "Streams per page" });
  await expect(pageSize).toHaveValue("25");
  await pageSize.selectOption("50");
  await expect.poll(() => incomingLimits).toContain("50");
  await expect(incoming.getByRole("link")).toHaveCount(50);

  await page.reload();
  await expect(pageSize).toHaveValue("50");
  await expect(incoming.getByRole("link")).toHaveCount(50);
  await expect.poll(() => incomingLimits.filter((limit) => limit === "50").length).toBeGreaterThan(1);
});

test("falls back to the default page size when local storage is invalid", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("tricklepay-page-size", "999");
  });
  const limits: Array<string | null> = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/streams" && url.searchParams.get("recipient") === TEST_ADDRESS) {
      limits.push(url.searchParams.get("limit"));
    }
  });
  await setupDashboard(page, { streams: [streamingStream({ recipient: TEST_ADDRESS })] });

  await expect(page.getByRole("combobox", { name: "Streams per page" })).toHaveValue("25");
  await expect.poll(() => limits).toContain("25");
});

test("projects before, during, and after a stream and reports invalid dates", async ({ page }) => {
  const startTime = Date.UTC(2025, 0, 1) / 1000;
  const stream = streamingStream({
    id: "777",
    totalAmount: "100000000",
    vested: "50000000",
    withdrawn: "0",
    withdrawable: "50000000",
    locked: "50000000",
    startTime: String(startTime),
    endTime: String(startTime + 600),
    cliffTime: String(startTime),
    progress: 5_000,
  });
  await stubApi(page, { streams: [stream] });
  await page.goto("/streams/777");

  const projection = page.getByRole("region", { name: "Projection calculator" });
  const dateInput = projection.getByLabel("Date and time");
  const result = projection.locator("#projection-result");
  const vested = result.getByText("Vested at that time").locator("..").locator("dd");
  const withdrawable = result.getByText("Withdrawable at that time").locator("..").locator("dd");

  await dateInput.fill(localDateTime(startTime - 60));
  await expect(result.getByText("Before stream starts — nothing vested yet.")).toBeVisible();
  await expect(vested).toHaveText("0");
  await expect(withdrawable).toHaveText("0");

  await dateInput.fill(localDateTime(startTime + 300));
  await expect(result.getByText("During the stream.")).toBeVisible();
  await expect(vested).toHaveText("5");
  await expect(withdrawable).toHaveText("5");

  await dateInput.fill(localDateTime(startTime + 660));
  await expect(result.getByText("After stream ends — fully vested.")).toBeVisible();
  await expect(vested).toHaveText("10");
  await expect(withdrawable).toHaveText("10");

  await dateInput.evaluate((element: HTMLInputElement) => {
    element.type = "text";
    const valueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    valueSetter?.call(element, "not-a-date");
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(result.getByText("Invalid date.")).toBeVisible();
});
