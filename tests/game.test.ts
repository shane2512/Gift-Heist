import assert from "node:assert/strict";
import test from "node:test";
import { Game, GameError } from "../server/game.ts";
import { makeGame, resolveRound, type RoundPlayer } from "../server/rules.ts";
import { memoryStore } from "../server/store.ts";
import { scenarios } from "../shared/scenarios.ts";
import type { Packet } from "../shared/types.ts";

function openRoom(game: Game, demo = true) {
  const ids = [game.create("Holly", demo)];
  const room = game.room(ids[0].roomCode);
  ids.push(game.join(room, "Fern"), game.join(room, "Pine"));
  const disconnects = ids.map(({ reconnectToken }) =>
    game.connect(room, reconnectToken, { send() {}, close() {} }),
  );
  return { ids, room, disconnects };
}

test("roles and cases are seeded, with enough distinct scenarios", () => {
  assert.equal(new Set(scenarios.map((s) => s.id)).size, 20);
  for (let count = 3; count <= 8; count++) {
    const game = makeGame(count, 1234);
    assert.deepEqual(game, makeGame(count, 1234));
    assert.equal(game.roles.length, count);
    assert.ok(game.roles.includes("Gift Thief"));
    assert.equal(new Set(game.cases.map((s) => s.id)).size, 3);
    if (count >= 4) assert.equal(new Set(game.roles).size, 4);
  }
});

test("round resolution handles protection, theft and public votes", () => {
  const scenario = scenarios[0];
  const players: RoundPlayer[] = [
    {
      id: "a",
      name: "Holly",
      assignment: { role: "Gift Thief", target: "A", text: "" },
      action: { kind: "steal", target: "A" },
      vote: { playerId: "a", suspectId: "b", giftId: "A" },
    },
    {
      id: "b",
      name: "Fern",
      assignment: { role: "Secret Santa", target: "a", text: "" },
      action: { kind: "protect", target: "a" },
      vote: { playerId: "b", suspectId: "a", giftId: "A" },
    },
    {
      id: "c",
      name: "Pine",
      assignment: { role: "Grinch", target: "A", text: "" },
      action: { kind: "pass" },
      vote: { playerId: "c", suspectId: "a", giftId: "B" },
    },
  ];
  const result = resolveRound(players, scenario);
  assert.equal(result.suspectId, null);
  assert.equal(result.recipientId, "a");
  assert.deepEqual(
    result.changes.map((c) => c.points),
    [2, 2, 2],
  );
  players[1].action = { kind: "chaos" };
  const unprotected = resolveRound(players, scenario);
  assert.equal(unprotected.suspectId, "a");
  assert.equal(unprotected.recipientId, null);
});

test("validates identity, host, stale commands, duplicate actions, and expiry", () => {
  const store = memoryStore();
  const game = new Game(store);
  const host = game.create("Solo", false);
  game.connect(game.room(host.roomCode), host.reconnectToken, {
    send() {},
    close() {},
  });
  assert.throws(
    () =>
      game.command(game.room(host.roomCode), host.reconnectToken, "start", {}),
    { status: 409 },
  );
  const { ids, room, disconnects } = openRoom(game);
  assert.throws(() => game.command(room, "bad", "start", {}), { status: 401 });
  assert.throws(() => game.command(room, ids[1].reconnectToken, "start", {}), {
    status: 403,
  });
  game.command(room, ids[0].reconnectToken, "start", {});
  assert.throws(
    () =>
      game.command(room, ids[2].reconnectToken, "ready", { game: 1, round: 2 }),
    { status: 409 },
  );
  const packets: Packet[] = [];
  const close = game.connect(room, ids[0].reconnectToken, {
    send(packet) {
      packets.push(packet);
    },
    close() {},
  });
  assert.equal(packets.at(-1)?.type, "snapshot");
  assert.equal(
    game.state(room, ids[0].reconnectToken).me.playerId,
    ids[0].playerId,
  );
  for (const id of ids)
    game.command(room, id.reconnectToken, "ready", { game: 1, round: 1 });
  assert.equal(game.state(room, ids[0].reconnectToken).room.phase, "scenario");
  room.deadline = Date.now() - 1;
  assert.throws(
    () =>
      game.command(room, ids[0].reconnectToken, "action", {
        game: 1,
        round: 1,
        kind: "steal",
        target: "rubbish",
      }),
    { status: 400 },
  );
  game.command(room, ids[0].reconnectToken, "action", {
    game: 1,
    round: 1,
    kind: "chaos",
  });
  assert.throws(
    () =>
      game.command(room, ids[0].reconnectToken, "action", {
        game: 1,
        round: 1,
        kind: "chaos",
      }),
    { status: 409 },
  );
  const guest = game.state(room, ids[1].reconnectToken);
  assert.equal(guest.me.ownAction, null);
  assert.equal(guest.room.reveal, null);
  disconnects.forEach((disconnect) => disconnect());
  close();
  room.lastActive = Date.now() - 31 * 60_000;
  assert.throws(() => game.room(room.code), GameError);
  assert.equal(store.get(room.code), undefined);
});

test("demo mode shortens an authoritative deadline and disconnected hosts transfer", () => {
  const game = new Game();
  const demo = openRoom(game);
  const normal = openRoom(game, false);
  for (const { ids, room } of [demo, normal]) {
    game.command(room, ids[0].reconnectToken, "start", {});
    for (const id of ids)
      game.command(room, id.reconnectToken, "ready", { game: 1, round: 1 });
  }
  assert.ok(
    demo.room.deadline! - demo.room.phaseStartedAt <
      normal.room.deadline! - normal.room.phaseStartedAt,
  );
  demo.disconnects[0]();
  demo.room.players.get(demo.room.host)!.disconnectedAt = Date.now() - 13_000;
  game.connect(demo.room, demo.ids[2].reconnectToken, {
    send() {},
    close() {},
  });
  assert.equal(demo.room.host, demo.ids[1].playerId);
});

test("the briefing has no deadline and waits for each player to confirm readiness", () => {
  const game = new Game();
  const { ids, room, disconnects } = openRoom(game);
  game.command(room, ids[0].reconnectToken, "start", {});
  room.phaseStartedAt -= 60_000;
  for (const id of ids.slice(0, 2)) {
    const state = game.command(room, id.reconnectToken, "ready", {
      game: 1,
      round: 1,
    });
    assert.equal(state.room.phase, "role");
    assert.equal(state.room.deadline, null);
    assert.ok(state.me.objectiveTarget);
    assert.ok(!JSON.stringify(state.room).includes("objectiveTarget"));
  }
  disconnects[2]();
  assert.equal(game.state(room, ids[0].reconnectToken).room.phase, "role");
  assert.throws(
    () =>
      game.command(room, ids[0].reconnectToken, "action", {
        game: 1,
        round: 1,
        kind: "pass",
      }),
    { status: 409 },
  );
  game.connect(room, ids[2].reconnectToken, { send() {}, close() {} });
  const next = game.command(room, ids[2].reconnectToken, "ready", {
    game: 1,
    round: 1,
  });
  assert.equal(next.room.phase, "scenario");
  assert.ok(next.room.deadline);
});
