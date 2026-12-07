import { test, expect, type Page } from "@playwright/test";
import type { Packet } from "../../shared/types.ts";

function capture(page: Page) {
  const packets: Packet[] = [];
  page.on("websocket", (socket) => {
    if (socket.url().endsWith("/stream"))
      socket.on("framereceived", (event) =>
        packets.push(JSON.parse(event.payload.toString())),
      );
  });
  return packets;
}
function snapshots(packets: Packet[]) {
  return packets.flatMap((packet) =>
    packet.type === "snapshot" ? [packet.state] : [],
  );
}

test("three browsers share live cases, keep secrets and replay after a refresh", async ({
  browser,
  baseURL,
}, info) => {
  const contexts = await Promise.all([
    browser.newContext({ baseURL, viewport: { width: 390, height: 844 } }),
    browser.newContext({ baseURL, viewport: { width: 450, height: 850 } }),
    browser.newContext({
      baseURL,
      viewport: { width: 960, height: 900 },
      reducedMotion: "reduce",
    }),
  ]);
  const [host, elf, santa] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  const pages = [host, elf, santa];
  const traffic = pages.map(capture);
  await host.goto("/?demo=1");
  await expect(
    host.getByRole("heading", { name: "Gift Heist." }),
  ).toBeVisible();
  expect(await host.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await host.screenshot({ path: info.outputPath("landing-390.png") });
  await host.getByRole("button", { name: "Play", exact: true }).click();
  await host.getByRole("button", { name: "Skip tutorial" }).click();
  await host.getByRole("button", { name: "Create a Heist" }).click();
  await host.getByLabel("Display name").fill("Nutcracker");
  await host.getByRole("button", { name: "Open the room" }).click();
  await expect(host.getByRole("heading", { name: "Crew lobby" })).toBeVisible();
  await expect(host.locator(".workshop figcaption")).toContainText(
    "Loading Bay",
  );
  await expect(
    host.getByRole("button", { name: "Deal secret roles" }),
  ).toBeDisabled();
  const code = new URL(host.url()).searchParams.get("room")!;
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  await Promise.all(
    [
      [elf, "Elf"],
      [santa, "Santa"],
    ].map(async ([page, label]) => {
      const tab = page as Page;
      await tab.goto("/?room=" + code + "&demo=1");
      await tab.getByRole("button", { name: "Skip tutorial" }).click();
      await expect(tab.getByLabel("Room code")).toHaveValue(code);
      await tab.getByLabel("Display name").fill(label as string);
      await tab.getByRole("button", { name: "Join the crew" }).click();
      await expect(
        tab.getByRole("heading", { name: "Crew lobby" }),
      ).toBeVisible();
    }),
  );
  await expect(
    host.getByRole("button", { name: "Deal secret roles" }),
  ).toBeEnabled();
  await expect(host.locator(".workshop-map .world-player")).toHaveCount(3);
  await host.getByRole("button", { name: "Deal secret roles" }).click();
  for (let round = 1; round <= 3; round++) {
    await Promise.all(
      pages.map((page) =>
        expect(
          page.getByRole("heading", { name: "Your secret role" }),
        ).toBeVisible(),
      ),
    );
    await expect(host.locator(".world-location")).toHaveText(
      ["Toy Workshop", "Gingerbread Kitchen", "Sleigh Hangar"][round - 1],
    );
    if (round === 1) {
      const id = snapshots(traffic[1]).at(-1)!.me.playerId;
      await elf.reload();
      await expect(
        elf.getByRole("heading", { name: "Your secret role" }),
      ).toBeVisible();
      expect(snapshots(traffic[1]).at(-1)!.me.playerId).toBe(id);
      await host.screenshot({ path: info.outputPath("envelope-390.png") });
      await santa.screenshot({ path: info.outputPath("briefing-desktop.png") });
      await expect(host.locator("#clock")).toHaveCount(0);
      await expect(host.locator(".role-target strong")).not.toBeEmpty();
      const wideMap = await santa.locator(".workshop-map").boundingBox();
      expect(wideMap!.width).toBeGreaterThan(850);
    }
    await Promise.all(
      [host, elf].map((page) =>
        page.getByRole("button", { name: /I.m ready/ }).click(),
      ),
    );
    await expect(
      host.getByRole("status").filter({ hasText: "2 of 3 players ready" }),
    ).toBeVisible();
    await expect(
      host.getByRole("heading", { name: "Your secret role" }),
    ).toBeVisible();
    await santa.getByRole("button", { name: /I.m ready/ }).click();
    await Promise.all(
      pages.map((page) =>
        expect(
          page.getByRole("heading", { name: "Make a secret move" }),
        ).toBeVisible(),
      ),
    );
    if (round === 1) {
      const screen = await host.locator(".workshop-map").boundingBox();
      const first = await host
        .locator(".gift-controls .pick")
        .nth(0)
        .boundingBox();
      const second = await host
        .locator(".gift-controls .pick")
        .nth(1)
        .boundingBox();
      expect(screen!.height).toBeGreaterThan(195);
      expect(first!.y).toBeGreaterThan(screen!.y + screen!.height);
      expect(first!.y).toEqual(second!.y);
      await host.screenshot({ path: info.outputPath("action-390.png") });
      await santa.getByText("Cause chaos", { exact: true }).click();
      await santa.getByRole("button", { name: "Lock in my move" }).click();
      await expect(host.getByText("1 of 3 players submitted")).toBeVisible();
      expect(snapshots(traffic[0]).at(-1)!.me.ownAction).toBeNull();
      expect(snapshots(traffic[2]).at(-1)!.me.ownAction).toEqual({
        kind: "chaos",
      });
    }
    await Promise.all(
      (round === 1 ? pages.slice(0, 2) : pages).map(async (page) => {
        await page.getByText("Play innocent", { exact: true }).click();
        await page.getByRole("button", { name: "Lock in my move" }).click();
      }),
    );
    await Promise.all(
      pages.map((page) =>
        expect(
          page.getByText("Your vote is public.", { exact: false }),
        ).toBeVisible(),
      ),
    );
    await Promise.all(
      pages.map(async (page, i) => {
        const next = page.getByRole("button", { name: "Next: pick a gift" });
        await expect(next).toBeDisabled();
        if (i === 0) {
          await page
            .getByRole("button", { name: "Select Elf as suspect" })
            .click();
        } else {
          await page
            .locator("#suspect-step")
            .getByText("Nutcracker", { exact: true })
            .click();
        }
        await next.click();
        await page.locator("#gift-step .pick-card").first().click();
        await page.getByRole("button", { name: "Cast public vote" }).click();
      }),
    );
    await expect(host.locator("#reveal-stage")).toHaveText(
      "Counting the votes",
    );
    await expect(host.locator("#reveal-stage")).toHaveText(
      "Opening the delivery crate",
    );
    await expect(host.locator("#reveal-result")).toBeVisible();
    if (round === 1)
      await host.screenshot({ path: info.outputPath("reveal-390.png") });
    const reveals = traffic.map(
      (packets) =>
        snapshots(packets).find(
          (state) =>
            state.room.phase === "reveal" && state.room.round === round,
        )!.room.reveal,
    );
    expect(reveals[0]).toEqual(reveals[1]);
    expect(reveals[1]).toEqual(reveals[2]);
  }
  await Promise.all(
    pages.map((page) =>
      expect(
        page.getByRole("heading", { name: "Holiday Heist Report" }),
      ).toBeVisible(),
    ),
  );
  const results = traffic.map(
    (packets) =>
      snapshots(packets).find((state) => state.room.phase === "finished")!.room,
  );
  expect(results[0].report).toEqual(results[1].report);
  expect(results[1].players).toEqual(results[2].players);
  await host.screenshot({ path: info.outputPath("report-390.png") });
  for (const packets of traffic) {
    for (const { room } of snapshots(packets).filter(
      (s) => s.room.phase !== "reveal" && s.room.phase !== "finished",
    )) {
      expect(room.reveal).toBeNull();
      expect(
        room.players.every(
          (player) =>
            Object.keys(player).sort().join() ===
            "connected,host,id,name,score,submitted",
        ),
      ).toBe(true);
      expect(JSON.stringify(room)).not.toMatch(
        /reconnectToken|objective|ownAction|leastLoved|wildest/,
      );
    }
  }
  await host.getByRole("button", { name: "Play again" }).click();
  await Promise.all(
    pages.map((page) =>
      expect(
        page.getByRole("heading", { name: "Your secret role" }),
      ).toBeVisible(),
    ),
  );
  expect(snapshots(traffic[0]).at(-1)!.room.game).toBe(2);
  await Promise.all(contexts.map((context) => context.close()));
});
