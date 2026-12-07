import assert from "node:assert/strict";
import test from "node:test";
import { botMove, matchup, newBattle, playTurn } from "../src/duel/combat.ts";
import { levelAt, loadProgress, recordResult } from "../src/duel/progress.ts";

test("matchups affect damage and quick strikes act before slower moves", () => {
  assert.equal(matchup("fox", "stag"), 1.5);
  assert.equal(matchup("fox", "yeti"), 0.67);
  const start = newBattle("a", "yeti", "stag", "easy", () => 0);
  const result = playTurn(start, "quick", () => 0.5);
  assert.equal(result.beats[0].actor, "player");
  assert.equal(result.beats[0].damage, 10);
  assert.equal(result.field.bot.active.energy, 2);
});

test("a voluntary switch uses the turn and an eliminated lead brings out the reserve", () => {
  const start = newBattle("a", "fox", "stag", "easy", () => 0);
  const switched = playTurn(start, "switch", () => 0.5);
  assert.equal(switched.beats[0].effect, "swap");
  assert.equal(switched.field.player.active.fighter, "stag");
  assert.equal(switched.field.player.reserve.hp, start.field.player.active.hp);
  assert.ok(switched.field.player.active.hp < start.field.player.reserve.hp);
  const low = {
    ...start,
    field: {
      ...start.field,
      player: {
        ...start.field.player,
        active: { ...start.field.player.active, hp: 1 },
      },
    },
  };
  const knocked = playTurn(low, "attack", () => 0.5);
  assert.equal(knocked.outcome, null);
  assert.equal(knocked.field.player.active.fighter, "stag");
  assert.equal(knocked.field.player.reserve.hp, 0);
});

test("guard charges a signature and an unblocked signature applies a status", () => {
  const start = newBattle("a", "fox", "stag", "easy", () => 0);
  assert.equal(
    playTurn(start, "burst", () => 0.5),
    start,
  );
  const guarded = playTurn(start, "guard", () => 0.5);
  assert.equal(guarded.field.player.active.energy, 3);
  const signature = playTurn(guarded, "burst", () => 0.5);
  assert.equal(signature.field.bot.active.status?.kind, "Scorched");
  assert.equal(signature.field.player.active.energy, 0);
  const next = playTurn(signature, "guard", () => 0.5);
  assert.ok(next.beats.some((beat) => beat.text.includes("scorch damage")));
});

test("hard bot can switch to exploit a matchup and XP awards remain idempotent", () => {
  const start = newBattle("a", "fox", "stag", "hard", () => 0.99);
  assert.equal(
    botMove(start, () => 0.5),
    "switch",
  );
  const field = {
    ...start.field,
    player: {
      ...start.field.player,
      active: { ...start.field.player.active, fighter: "yeti" as const },
    },
    bot: {
      ...start.field.bot,
      active: { ...start.field.bot.active, fighter: "fox" as const },
      reserve: { ...start.field.bot.reserve, fighter: "stag" as const },
    },
  };
  assert.equal(
    botMove({ ...start, field }, () => 0.5),
    "switch",
  );
  const last = {
    ...start,
    field: {
      ...start.field,
      bot: {
        active: { ...start.field.bot.active, hp: 1 },
        reserve: { ...start.field.bot.reserve, hp: 0 },
      },
    },
  };
  const finished = playTurn(last, "quick", () => 0.9);
  assert.equal(finished.outcome, "win");
  assert.equal(playTurn(finished, "attack"), finished);
  const progress = recordResult(loadProgress(null), finished);
  assert.equal(progress.xp, 120);
  assert.equal(progress.counts.hard.win, 1);
  assert.equal(progress.bestStreak, 1);
  const loaded = loadProgress(JSON.stringify(progress));
  assert.deepEqual(loaded, progress);
  assert.equal(recordResult(loaded, finished), loaded);
  assert.deepEqual(levelAt(loaded.xp), { level: 2, current: 20, next: 100 });
  assert.equal(loadProgress("{broken").xp, 0);
});

test("the final seal hands over the gift and extracting wins with both rivals still alive", () => {
  const battle = newBattle("heist", "fox", "yeti", "easy", () => 0.99);
  const predictable = () => 0.5;
  assert.equal(playTurn(battle, "extract", predictable), battle);
  const cracked = playTurn(battle, "attack", predictable);
  assert.deepEqual(cracked.gift, { seals: 1, carrier: null, extracted: null });
  const taken = playTurn(cracked, "attack", predictable);
  assert.equal(taken.gift.carrier, "player");
  const escaped = playTurn(taken, "extract", predictable);
  assert.equal(escaped.outcome, "win");
  assert.equal(escaped.gift.extracted, "player");
  assert.ok(escaped.field.bot.active.hp > 0);
  assert.ok(escaped.field.bot.reserve.hp > 0);
});

test("the rival can steal the gift during extraction and escape on its next turn", () => {
  const battle = newBattle("heist", "fox", "stag", "easy", () => 0, "yeti");
  const carrying = {
    ...battle,
    gift: { seals: 0, carrier: "player" as const, extracted: null },
  };
  const intercepted = playTurn(carrying, "extract", () => 0.5);
  assert.equal(intercepted.outcome, null);
  assert.equal(intercepted.gift.carrier, "bot");
  assert.ok(
    intercepted.beats.some((beat) =>
      beat.text.includes("extraction was stopped"),
    ),
  );
  const escaped = playTurn(intercepted, "guard", () => 0.5);
  assert.equal(escaped.gift.extracted, "bot");
  assert.equal(escaped.outcome, "loss");
});

test("rooting the carrier interrupts extraction even without an elemental advantage", () => {
  const battle = newBattle("heist", "fox", "yeti", "easy", () => 0.99);
  const carrying = {
    ...battle,
    gift: { seals: 0, carrier: "player" as const, extracted: null },
    field: {
      ...battle.field,
      bot: {
        ...battle.field.bot,
        active: { ...battle.field.bot.active, energy: 3 },
      },
    },
  };
  const intercepted = playTurn(carrying, "extract", () => 0.2);
  assert.equal(intercepted.field.player.active.status?.kind, "Rooted");
  assert.equal(intercepted.gift.carrier, "player");
  assert.equal(intercepted.outcome, null);
  assert.equal(playTurn(intercepted, "extract"), intercepted);
});
