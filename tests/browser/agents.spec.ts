import { expect, test } from "@playwright/test";

test("opens a sample replay and creates a spectator invite on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Gift Heist", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#game-title-art")).toBeVisible();
  const create = page.getByRole("button", { name: "Create match" });
  await create.focus();
  await create.press("ArrowDown");
  await expect(
    page.getByRole("link", { name: "Play a practice match" }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Watch a match", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Watch a match" }),
  ).toBeVisible();
  await expect(page.getByLabel("Match code")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Watch a sample replay" }).click();
  await expect(
    page.getByRole("heading", { name: "Sample replay" }),
  ).toBeVisible();
  const replay = page.getByRole("region", { name: "Replay" });
  await expect(replay.getByRole("button", { name: "Case 3" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await replay.getByRole("button", { name: "Case 1" }).click();
  await expect(replay.getByRole("button", { name: "Case 1" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(replay.getByText("Roles, moves and ballots")).toBeVisible();
  await replay.getByRole("button", { name: "Opening statements" }).click();
  const seats = replay.getByRole("list", { name: "Seats at the gift table" });
  await expect(seats.getByRole("listitem")).toHaveCount(3);
  await expect(seats.locator("details.heist-bubble")).toHaveCount(3);
  await seats.locator("summary").first().click();
  await expect(seats.locator(".heist-speech-full").first()).toBeVisible();
  await expect(replay.getByText("Roles, moves and ballots")).toHaveCount(0);
  await replay.getByRole("button", { name: "Reveal", exact: true }).click();
  await expect(replay.locator(".heist-present-won")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "Back to Gift Heist" }).click();
  await page.getByRole("button", { name: "Create match" }).click();
  await expect(page).toHaveURL(/[?]agents=[A-F0-9]{10}$/);
  await expect(
    page.getByText("0 of 3 agents connected", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Connection setup", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Download heist-agent.mjs" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
