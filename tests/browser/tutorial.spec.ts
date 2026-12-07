import { expect, test } from "@playwright/test";

test("first-time players can practice, recover from a wrong choice, and win", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/rooms"))
      requests.push(request.url());
  });

  await page.goto("/?classic=1");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Try a tutorial round?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Try tutorial" }).click();
  await expect(page.getByRole("heading", { name: "Gift Thief" })).toBeVisible();
  await page.getByRole("button", { name: "Ready", exact: true }).click();

  const lock = page.getByRole("button", { name: "Lock in my move" });
  await expect(lock).toBeDisabled();
  await page.getByRole("button", { name: "Mismatched Mug" }).click();
  await lock.click();
  await expect(
    page.getByRole("status").filter({ hasText: "Try again" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Toy Train" }).click();
  await page.screenshot({ path: info.outputPath("practice-390.png") });
  await lock.click();

  await page.getByRole("button", { name: "Pip", exact: true }).click();
  await page.getByRole("button", { name: "Next: pick a gift" }).click();
  await page.getByRole("button", { name: "Toy Train" }).click();
  await page.getByRole("button", { name: "Cast public vote" }).click();
  await expect(
    page.getByRole("heading", { name: "You won the practice round!" }),
  ).toBeVisible();
  await expect(page.getByText("2 points", { exact: true })).toBeVisible();
  expect(requests).toEqual([]);

  await page.getByRole("button", { name: "Play with friends" }).click();
  await expect(
    page.getByRole("button", { name: "Create a Heist" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Join a Room" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Practice tutorial" }),
  ).toBeVisible();
});

test("exiting the tutorial preserves an invite", async ({ page }) => {
  await page.goto("/?room=ABC234&demo=1");
  await page.getByRole("button", { name: "Try tutorial" }).click();
  await page.getByRole("button", { name: "Exit tutorial" }).click();
  await expect(page.getByLabel("Room code")).toHaveValue("ABC234");
  await expect(
    page.getByRole("button", { name: "Join the crew" }),
  ).toBeVisible();
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
});
