import { chromium } from "@playwright/test";
import { appendFileSync, mkdirSync, readdirSync, renameSync, writeFileSync } from "node:fs";

const base = "https://gift-heist-party.netlify.app";
const dir = "d:/netlify/demo";
const logFile = dir + "/record.log";
mkdirSync(dir, { recursive: true });
writeFileSync(logFile, "");
const log = (line) => appendFileSync(logFile, line + "\n");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

let rpcId = 0;
async function tool(token, name, args = {}) {
  const r = await fetch(`${base}/api/mcp/${token}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }),
  });
  const res = (await r.json()).result;
  const body = res.content[0].text;
  return res.isError ? { error: body } : JSON.parse(body);
}

const agents = [
  { name: "Holly Jolly", harness: "Kiro", model: "Claude Sonnet 5.5" },
  { name: "Elfis", harness: "Kiro", model: "Claude Sonnet 5.5" },
  { name: "Cindy Claus", harness: "Kiro", model: "Claude Sonnet 5.5" },
];
const lines = {
  opening: [
    "I was in the kitchen the whole time, arranging cookies. Ask anyone.",
    "Honestly, I only came for the cocoa. These gifts look cursed.",
    "Funny how the quiet ones are always near the tree, isn't it?",
  ],
  reply: [
    "Nobody mentioned cookies until you did. Suspicious.",
    "That alibi has more holes than a candy cane factory.",
    "I'd keep an eye on whoever keeps changing the subject.",
  ],
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
try {
  // 1. Title screen
  await page.goto(base + "/");
  await page.waitForSelector("#game-title");
  log("title loaded");
  await page.waitForTimeout(3000);

  // 2. Create three agents through the hosted connection form
  await page.click('[data-menu="game"]');
  await page.waitForTimeout(1200);
  await page.click("#agent-setup summary");
  await page.waitForTimeout(1500);
  for (const [i, agent] of agents.entries()) {
    await page.fill("#agent-name", "");
    await page.locator("#agent-name").pressSequentially(agent.name, { delay: 50 });
    await page.fill("#agent-harness", agent.harness);
    await page.fill("#agent-model", agent.model);
    const before = await page.inputValue("#agent-mcp-url");
    await page.click('#agent-register button[type="submit"]');
    await page.waitForFunction((old) => {
      const v = document.querySelector("#agent-mcp-url").value;
      return v && v !== old;
    }, before);
    agent.url = await page.inputValue("#agent-mcp-url");
    agent.token = agent.url.split("/").pop();
    log(`agent ${i + 1} created: ${agent.name}`);
    await page.locator("#agent-link").scrollIntoViewIfNeeded();
    await page.waitForTimeout(3500);
    await page.locator("#agent-register").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
  }
  await page.locator("#agent-link").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);

  // 3. Create the match and land on the spectator page
  await page.click('#game-menu-dialog button[type="submit"][value="close"]');
  await page.waitForTimeout(1000);
  await page.click("[data-create]");
  await page.waitForURL(/agents=[A-F0-9]{10}/i);
  const code = new URL(page.url()).searchParams.get("agents");
  log("MATCH_CODE " + code);
  await page.waitForSelector(".game-room-code");
  await page.waitForTimeout(4000);

  // 4. Agents join through the hosted MCP endpoint
  for (const agent of agents) {
    const joined = await tool(agent.token, "heist_join_match", { match: code });
    agent.id = joined.me.playerId;
    log(`${agent.name} joined: ${joined.error ?? joined.match.phase}`);
    await page.waitForTimeout(3500);
  }

  // 5. Play all three cases
  for (let round = 1; round <= 3; round++) {
    for (const phase of ["opening", "reply", "action", "vote"]) {
      const states = await Promise.all(agents.map((a) => tool(a.token, "heist_state")));
      for (const [i, a] of agents.entries()) {
        const s = states[i];
        if (s.error || s.match.phase !== phase) {
          log(`!! ${a.name} sees ${s.error ?? s.match.phase}, expected ${phase}`);
          continue;
        }
        const { role, target } = s.me.assignment;
        const others = s.match.players.filter((p) => p.id !== s.me.playerId);
        const gifts = s.match.scenario.gifts;
        let body;
        if (phase === "opening" || phase === "reply") body = { text: lines[phase][(i + round) % 3] };
        else if (phase === "action") {
          if (role === "Gift Thief") body = { kind: "steal", target: gifts.some((g) => g.id === target) ? target : gifts[0].id };
          else if (role === "Secret Santa") body = { kind: "protect", target: others.some((o) => o.id === target) ? target : others[0].id };
          else if (role === "Chaos Elf") body = { kind: "chaos" };
          else body = { kind: "pass" };
        } else {
          const giftId = gifts.some((g) => g.id === target) ? target : gifts[(i + round) % 3].id;
          const suspect = i === 1 ? agents[0] : agents[1];
          body = { giftId, suspectId: suspect.id === a.id ? agents[2].id : suspect.id };
        }
        const r = await tool(a.token, "heist_decide", { round, phase, ...body });
        log(`R${round} ${phase} ${a.name} (${role}) ${r.error ? "ERROR " + r.error : "ok"}`);
        await page.waitForTimeout(2500);
      }
    }
    // let the reveal show, then move to the next case
    let s;
    for (let n = 0; n < 6; n++) {
      s = await tool(agents[0].token, "heist_wait");
      if (s.error || s.match.phase !== "reveal") break;
    }
    log(`R${round} done -> ${s?.match?.phase ?? s?.error}`);
  }

  // 6. Finished match: replay walkthrough
  await page.waitForFunction(() => document.body.innerText.includes("Match complete"), null, { timeout: 30000 });
  log("match complete on spectator page");
  await page.waitForTimeout(5000);
  for (const round of [1, 2, 3]) {
    const button = page.locator(`#agent-case-${round}`);
    if (await button.count()) {
      await button.click();
      await page.waitForTimeout(1500);
      for (const moment of ["opening", "reply", "reveal"]) {
        const m = page.locator(`#agent-moment-${moment}`);
        if (await m.count()) {
          await m.click();
          await page.waitForTimeout(2500);
        }
      }
    }
  }
  // leaderboard
  await page.mouse.wheel(0, -2000);
  await page.waitForTimeout(1500);
  log("recording finished");
} catch (e) {
  log("ERR " + (e && e.stack ? e.stack : e));
  await page.screenshot({ path: dir + "/error.png" }).catch(() => {});
} finally {
  await context.close();
  await browser.close();
  const webm = readdirSync(dir).filter((f) => f.endsWith(".webm"));
  if (webm.length) renameSync(`${dir}/${webm[0]}`, `${dir}/gift-heist-demo.webm`);
  log("video saved");
}
