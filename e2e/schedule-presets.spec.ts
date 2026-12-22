import { expect, test } from "@playwright/test";

import { formatUtcFromUnixSeconds } from "../lib/timezone";
import { TOKEN_ID, stubApi, stubChain, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// Local time is pinned to UTC and the clock to a fixed instant, so each preset
// resolves to the same dates on every run.
test.use({ timezoneId: "UTC" });
const NOW = new Date("2026-03-15T12:00:00Z");

const utc = (iso: string) => formatUtcFromUnixSeconds(String(Date.parse(`${iso}:00Z`) / 1000));

const PRESETS = [
  { label: "1 month, linear", start: "2026-03-15T12:00", end: "2026-04-15T12:00", cliff: "" },
  { label: "1 year, 3-month cliff", start: "2026-03-15T12:00", end: "2027-03-15T12:00", cliff: "2026-06-15T12:00" },
  { label: "4 years, 1-year cliff", start: "2026-03-15T12:00", end: "2030-03-15T12:00", cliff: "2027-03-15T12:00" },
];

for (const preset of PRESETS) {
  test(`preset "${preset.label}" fills the dates and the review shows them`, async ({ page }) => {
    const store: StreamStore = { streams: [] };
    await page.clock.setFixedTime(NOW);
    await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
    await stubApi(page, store);
    await stubChain(page, { address: TEST_ADDRESS });

    await page.goto("/create");
    await page.getByRole("group", { name: "Schedule presets" }).getByRole("button", { name: preset.label }).click();

    await expect(page.getByLabel("Start", { exact: true })).toHaveValue(preset.start);
    await expect(page.getByLabel("End", { exact: true })).toHaveValue(preset.end);
    await expect(page.getByLabel("Cliff (optional)", { exact: true })).toHaveValue(preset.cliff);

    await page.getByLabel("Recipient address").fill(TEST_ADDRESS);
    await page.getByLabel("Token contract id").fill(TOKEN_ID);
    await page.getByLabel("Amount", { exact: true }).fill("100");
    await page.getByRole("button", { name: "Review stream" }).click();

    const review = page.getByRole("region", { name: "Review stream" });
    await expect(review).toBeVisible();
    await expect(review).toContainText(utc(preset.start));
    await expect(review).toContainText(utc(preset.end));
    if (preset.cliff) {
      await expect(review).toContainText(utc(preset.cliff));
    } else {
      await expect(review).toContainText("None (streams from the start)");
    }
  });
}
