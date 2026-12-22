import { test, expect, type Page } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// The withdrawal notification opt-in. The browser Notification API is replaced
// with a stub so each test controls the permission and can count prompts.

interface NotificationStubOptions {
  initial: "default" | "granted" | "denied";
  answer: "granted" | "denied";
}

function installNotificationStub(options: NotificationStubOptions): void {
  const w = window as unknown as { __permissionRequests: number };
  w.__permissionRequests = 0;
  class StubNotification {
    static permission: string = options.initial;
    static async requestPermission(): Promise<string> {
      w.__permissionRequests += 1;
      StubNotification.permission = options.answer;
      return options.answer;
    }
    constructor(_title: string, _options?: unknown) {}
  }
  (window as unknown as { Notification: unknown }).Notification = StubNotification;
}

async function openStream(page: Page, stub: NotificationStubOptions): Promise<void> {
  const store: StreamStore = {
    streams: [streamingStream({ id: "1", sender: TEST_ADDRESS, recipient: TEST_ADDRESS })],
  };
  await page.addInitScript(installNotificationStub, stub);
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });
  await page.goto("/streams/1");
  await expect(page.getByRole("heading", { name: "Stream #1" })).toBeVisible();
}

const requests = (page: Page) =>
  page.evaluate(() => (window as unknown as { __permissionRequests: number }).__permissionRequests);

test.describe("withdrawal notification opt-in", () => {
  test("a granted permission is remembered across a reload", async ({ page }) => {
    await openStream(page, { initial: "granted", answer: "granted" });

    const checkbox = page.getByRole("checkbox", { name: /Notify me when a withdrawal is available/ });
    await checkbox.check();
    await expect(checkbox).toBeChecked();

    await page.reload();
    await expect(
      page.getByRole("checkbox", { name: /Notify me when a withdrawal is available/ }),
    ).toBeChecked();
  });

  test("a denied permission shows the blocked message", async ({ page }) => {
    await openStream(page, { initial: "default", answer: "denied" });

    await page.getByRole("checkbox", { name: /Notify me when a withdrawal is available/ }).click();
    await expect(page.getByRole("alert")).toContainText(
      "Notifications are blocked in your browser settings.",
    );
  });

  test("never asks for permission on page load", async ({ page }) => {
    await openStream(page, { initial: "default", answer: "granted" });

    expect(await requests(page)).toBe(0);

    await page.getByRole("checkbox", { name: /Notify me when a withdrawal is available/ }).check();
    await expect.poll(() => requests(page)).toBe(1);
  });
});
