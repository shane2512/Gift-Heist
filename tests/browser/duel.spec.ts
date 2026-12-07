import { expect, test } from "@playwright/test";

test("solo creatures switch, resolve moves in sequence, and keep XP after reload", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?solo=1");
  await expect(
    page.getByRole("heading", { name: "Frostlight Arena" }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("arena-mobile.png"),
    fullPage: true,
  });
  for (const mode of ["Hard", "Medium", "Easy"]) {
    const button = page.getByRole("button", { name: mode, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByRole("button", { name: "Start duel" }).click();
  await expect(page.getByText("Easy bot", { exact: true })).toBeVisible();
  const strike = page.locator('[data-move="attack"]');
  const defend = page.locator('[data-move="guard"]');
  const signature = page.locator('[data-move="burst"]');
  await expect(signature).toBeDisabled();
  await page.getByRole("button", { name: /Switch to Holly Stag/ }).click();
  await expect(
    page
      .locator(".arena-hud .fighter-hud")
      .filter({ has: page.getByText("You", { exact: true }) })
      .getByText("Holly Stag"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Switch to Candle Fox/ }),
  ).toBeVisible();
  await defend.click();
  await signature.click();
  await page.screenshot({ path: info.outputPath("battle-mobile.png") });
  const result = page.locator("#duel-result-heading");
  for (let rounds = 0; rounds < 30 && !(await result.isVisible()); rounds++) {
    await expect
      .poll(
        async () => (await result.isVisible()) || (await strike.isVisible()),
      )
      .toBe(true);
    if (await result.isVisible()) break;
    if (await signature.isEnabled()) await signature.click();
    else await strike.click();
  }
  await expect(result).toContainText(/\+\d+ XP/);
  const earned = (await result.innerText()).match(/\+(\d+) XP/)![1];
  await page.getByRole("link", { name: "Stats", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Battle stats" }),
  ).toBeVisible();
  await expect(
    page.getByText(earned + " total XP", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".recent-duels li")).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByText(earned + " total XP", { exact: true }),
  ).toBeVisible();
});
test("walking the trail leads to a specific rival", async ({ page }, info) => {
  await page.goto("/?solo=1");
  await page.getByRole("link", { name: "Trail", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Snowlight Trail" }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("trail.png") });
  await page.getByRole("button", { name: "Move down" }).click();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Challenge Frost Yeti" }).click();
  await expect(
    page.getByRole("heading", { name: "Frostlight Arena" }),
  ).toBeVisible();
  await expect(
    page.locator(".arena-hud").getByText("Frost Yeti"),
  ).toBeVisible();
});

test("mobile player can break both seals and win by extracting the gift", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Math.random = () => 0.99;
  });
  await page.goto("/?solo=1");
  await page.getByRole("button", { name: "Easy", exact: true }).click();
  await page.getByRole("button", { name: "Start duel" }).click();
  const heist = page.locator(".heist-status");
  const attack = page.locator('[data-move="attack"]');
  await expect(heist).toContainText("2 seals left");
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const spark = document.querySelector(".gift-effect-seal i");
      if (!spark) return;
      document.documentElement.dataset.sealAnimation =
        getComputedStyle(spark).animationName;
      observer.disconnect();
    });
    observer.observe(document.querySelector("#app")!, { childList: true });
  });
  await attack.click();
  await expect(heist).toContainText("1 seal left");
  await expect(page.locator("html")).toHaveAttribute(
    "data-seal-animation",
    "none",
  );
  await attack.click();
  await expect(heist).toContainText("You hold the gift");
  await page.getByRole("button", { name: /Extract gift/ }).click();
  await expect(page.locator("#duel-result-heading")).toContainText("Victory");
  await expect(page.locator(".duel-result")).toContainText("and escaped!");
});

test("sound starts on interaction and can be muted across reloads", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const createOscillator = AudioContext.prototype.createOscillator;
    let voices = 0;
    AudioContext.prototype.createOscillator = function () {
      const oscillator = createOscillator.call(this);
      document.documentElement.dataset.soundVoices = String(++voices);
      return oscillator;
    };
  });
  await page.goto("/?solo=1");
  const sound = page.getByRole("button", { name: "Sound", exact: true });
  const pageElement = page.locator("html");
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await expect(pageElement).not.toHaveAttribute("data-sound-voices", /./);
  await page.getByRole("button", { name: "Start duel" }).click();
  await expect(pageElement).toHaveAttribute("data-sound-voices", /[1-9]/);
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Start duel" }).click();
  await page.locator('[data-move="guard"]').click();
  await expect(page.locator(".duel-shield")).toBeVisible();
  await expect(page.locator(".duel-shield")).toHaveCSS(
    "animation-name",
    "shield-pulse",
  );
  await expect(pageElement).not.toHaveAttribute("data-sound-voices", /./);
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await expect(pageElement).toHaveAttribute("data-sound-voices", /[1-9]/);
});
