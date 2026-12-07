import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Action, Identity, Phase, Snapshot } from "../shared/types.ts";
import {
  finalReport,
  makeGame,
  objective,
  resolveRound,
  seeded,
  shuffle,
} from "./rules.ts";
import {
  memoryStore,
  type Connection,
  type Player,
  type Room,
  type RoomStore,
} from "./store.ts";

export const roomCodePattern = /^[A-HJ-NP-Z2-9]{6}$/;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const normal = {
  scenario: 8_000,
  action: 24_000,
  vote: 24_000,
  reveal: 9_000,
};
const demo = {
  scenario: 2_000,
  action: 16_000,
  vote: 18_000,
  reveal: 4_500,
};
const expiry = 30 * 60_000;
const hostGrace = 12_000;

export class GameError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class Game {
  private store: RoomStore;
  constructor(store: RoomStore = memoryStore()) {
    this.store = store;
  }

  room(code: string) {
    if (!roomCodePattern.test(code))
      throw new GameError(400, "Use a valid six-character room code.");
    const room = this.store.get(code);
    if (!room)
      throw new GameError(
        404,
        "This room is gone or the code is incorrect. Check the invite and try again.",
      );
    if (this.expired(room)) {
      this.remove(room);
      throw new GameError(410, "This room expired. Create a new heist.");
    }
    return room;
  }

  private expired(room: Room) {
    return (
      Date.now() - room.lastActive >= expiry &&
      !this.players(room).some((player) => player.connections.size)
    );
  }

  private remove(room: Room) {
    clearTimeout(room.timer);
    clearTimeout(room.hostTimer);
    this.store.delete(room.code);
  }

  private players(room: Room) {
    return [...room.players.values()];
  }

  private player(room: Room, token: unknown) {
    const player = this.players(room).find((player) => player.token === token);
    if (!player)
      throw new GameError(
        401,
        "Your player pass is missing or expired. Use the room invite to join.",
      );
    return player;
  }

  create(name: unknown, fast: unknown): Identity {
    if (fast !== undefined && typeof fast !== "boolean")
      throw new GameError(400, "Demo must be true or false.");
    const clean = this.name(name);
    this.sweep();
    if ([...this.store.all()].length >= 500)
      throw new GameError(503, "All case files are in use. Try again shortly.");
    let code: string;
    do {
      code = Array.from(
        { length: 6 },
        () => alphabet[randomInt(alphabet.length)],
      ).join("");
    } while (this.store.get(code));
    const now = Date.now();
    const room: Room = {
      code,
      demo: fast === true,
      seed: randomInt(1, 2 ** 31),
      game: 0,
      host: "",
      players: new Map(),
      phase: "lobby",
      phaseStartedAt: now,
      deadline: null,
      round: 0,
      cases: [],
      reveal: null,
      report: null,
      events: [],
      lastActive: now,
    };
    this.store.set(room);
    const identity = this.add(room, clean);
    room.host = identity.playerId;
    return identity;
  }

  sweep() {
    for (const room of this.store.all())
      if (this.expired(room)) this.remove(room);
  }

  private name(input: unknown) {
    const name =
      typeof input === "string" ? input.trim().replace(/\s+/gu, " ") : "";
    if (
      !name ||
      [...name].length > 20 ||
      /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name)
    )
      throw new GameError(400, "Enter a display name of 1–20 characters.");
    return name;
  }

  join(room: Room, input: unknown): Identity {
    if (room.phase !== "lobby")
      throw new GameError(
        409,
        "This heist already started. Reopen your original tab to reconnect.",
      );
    if (room.players.size >= 8)
      throw new GameError(
        409,
        "This room is full. Start another heist for your crew.",
      );
    const name = this.name(input);
    if (
      this.players(room).some(
        (player) => player.name.toLowerCase() === name.toLowerCase(),
      )
    )
      throw new GameError(409, "That name is taken in this room.");
    const identity = this.add(room, name);
    this.publish(room);
    return identity;
  }

  private add(room: Room, name: string): Identity {
    const id = randomUUID();
    const token = randomBytes(32).toString("base64url");
    room.players.set(id, {
      id,
      token,
      name,
      disconnectedAt: Date.now(),
      connections: new Set(),
      role: null,
      assignment: null,
      action: null,
      vote: null,
      ready: false,
      score: 0,
      suspicions: 0,
      chaos: 0,
    });
    this.event(room, name + " joined the crew.");
    return { roomCode: room.code, playerId: id, reconnectToken: token };
  }

  connect(room: Room, token: unknown, connection: Connection) {
    const player = this.player(room, token);
    this.catchUp(room);
    const wasOffline = player.connections.size === 0;
    player.connections.add(connection);
    if (wasOffline) this.event(room, player.name + " is online.");
    this.checkHost(room);
    this.publish(room);
    return () => {
      if (!player.connections.delete(connection) || player.connections.size)
        return;
      player.disconnectedAt = Date.now();
      this.event(room, player.name + " went offline.");
      this.checkHost(room);
      this.publish(room);
    };
  }

  private checkHost(room: Room) {
    clearTimeout(room.hostTimer);
    const host = room.players.get(room.host);
    if (!host || host.connections.size) return;
    const replacement = this.players(room).find(
      (player) => player.connections.size,
    );
    if (!replacement) return;
    const delay = host.disconnectedAt + hostGrace - Date.now();
    if (delay > 0) {
      room.hostTimer = setTimeout(() => {
        this.checkHost(room);
        this.publish(room);
      }, delay);
      room.hostTimer.unref();
      return;
    }
    room.host = replacement.id;
    this.event(room, replacement.name + " took over as host.");
  }

  state(room: Room, token: unknown) {
    const player = this.player(room, token);
    this.catchUp(room);
    return this.snapshot(room, player);
  }

  private snapshot(room: Room, player: Player): Snapshot {
    const {
      code,
      demo,
      game,
      phase,
      phaseStartedAt,
      deadline,
      round,
      reveal,
      report,
      events,
    } = room;
    const current = room.cases[round - 1];
    const scenario = current
      ? {
          id: current.id,
          title: current.title,
          prompt: current.prompt,
          gifts: current.gifts,
          voteQuestion: current.voteQuestion,
        }
      : null;
    const players = this.players(room);
    return {
      room: {
        code,
        demo,
        game,
        phase,
        phaseStartedAt,
        deadline,
        round,
        scenario,
        reveal,
        report,
        events,
        players: players.map((other) => ({
          id: other.id,
          name: other.name,
          connected: !!other.connections.size,
          score: other.score,
          host: other.id === room.host,
          submitted: Boolean(
            phase === "action"
              ? other.action
              : phase === "vote"
                ? other.vote
                : phase === "role"
                  ? other.ready
                  : false,
          ),
        })),
        votes:
          phase === "vote" || phase === "reveal" || phase === "finished"
            ? players.flatMap((other) => (other.vote ? [other.vote] : []))
            : [],
      },
      me: {
        playerId: player.id,
        role: player.role,
        objective: player.assignment?.text ?? null,
        objectiveTarget: player.assignment?.target ?? null,
        ownAction: player.action,
      },
      serverTime: Date.now(),
    };
  }

  private publish(room: Room) {
    room.lastActive = Date.now();
    for (const player of this.players(room)) {
      if (!player.connections.size) continue;
      const packet = {
        type: "snapshot" as const,
        state: this.snapshot(room, player),
      };
      for (const connection of player.connections) connection.send(packet);
    }
  }

  private event(room: Room, message: string) {
    room.events = [...room.events.slice(-7), message];
  }

  command(
    room: Room,
    token: unknown,
    command: string,
    body: Record<string, unknown>,
  ) {
    const player = this.player(room, token);
    this.catchUp(room);
    if (command === "start" || command === "restart") {
      if (player.id !== room.host || !player.connections.size)
        throw new GameError(403, "Only the host can open a new case.");
      if (room.phase !== (command === "start" ? "lobby" : "finished"))
        throw new GameError(409, "A new case can't start during this phase.");
      this.start(room);
    } else {
      const phase = command === "ready" ? "role" : command;
      if (
        room.phase !== phase ||
        body.game !== room.game ||
        body.round !== room.round
      )
        throw new GameError(
          409,
          "That phase has closed. Check the current case file.",
        );
      if (command === "ready") {
        if (player.ready)
          throw new GameError(409, "You already marked yourself ready.");
        player.ready = true;
        if (this.players(room).every((other) => other.ready))
          this.phase(room, "scenario");
      } else if (command === "action") {
        if (player.action)
          throw new GameError(409, "Your action is already sealed.");
        player.action = this.validateAction(room, player, body);
      } else if (command === "vote") {
        if (player.vote)
          throw new GameError(409, "Your vote is already on the record.");
        const { suspectId, giftId } = body;
        if (
          typeof suspectId !== "string" ||
          !room.players.has(suspectId) ||
          suspectId === player.id ||
          typeof giftId !== "string" ||
          !room.cases[room.round - 1].gifts.some((gift) => gift.id === giftId)
        ) {
          throw new GameError(
            400,
            "Vote for another player and one gift from this case.",
          );
        }
        player.vote = { playerId: player.id, suspectId, giftId };
      }
      if (phase === "action" || phase === "vote") {
        const all = this.players(room).every((other) =>
          phase === "action" ? other.action : other.vote,
        );
        if (all && room.deadline && room.deadline > Date.now() + 500)
          this.schedule(room, Date.now() + 500);
      }
    }
    this.publish(room);
    return this.snapshot(room, player);
  }

  private validateAction(
    room: Room,
    player: Player,
    body: Record<string, unknown>,
  ): Action {
    const { kind, target } = body;
    const scenario = room.cases[room.round - 1];
    if ((kind === "chaos" || kind === "pass") && target === undefined)
      return { kind };
    if (
      typeof target === "string" &&
      ((kind === "steal" &&
        scenario.gifts.some((gift) => gift.id === target)) ||
        (kind === "protect" &&
          target !== player.id &&
          room.players.has(target)))
    )
      return { kind, target };
    throw new GameError(
      400,
      "Choose an action and a valid target from this case.",
    );
  }

  private start(room: Room) {
    const active = this.players(room).filter(
      (player) => player.connections.size,
    );
    if (active.length < 3)
      throw new GameError(
        409,
        "Connect at least three players before starting.",
      );
    for (const player of this.players(room))
      if (!player.connections.size) room.players.delete(player.id);
    room.game++;
    room.round = 0;
    room.report = null;
    room.events = [];
    const { roles, cases } = makeGame(active.length, room.seed ^ room.game);
    room.cases = cases;
    active.forEach((player, index) =>
      Object.assign(player, {
        role: roles[index],
        score: 0,
        suspicions: 0,
        chaos: 0,
      }),
    );
    this.nextRound(room);
  }

  private nextRound(room: Room) {
    room.round++;
    room.reveal = null;
    const random = seeded(room.seed ^ (room.game << 8) ^ room.round);
    const players = this.players(room);
    const roles =
      room.round === 1
        ? players.map((player) => player.role!)
        : shuffle(
            players.map((player) => player.role!),
            random,
          );
    for (const [index, player] of players.entries()) {
      player.role = roles[index];
      player.ready = false;
      player.action = null;
      player.vote = null;
      player.assignment = objective(
        player.role!,
        player.id,
        players,
        room.cases[room.round - 1],
        random,
      );
    }
    this.phase(room, "role");
  }

  private phase(room: Room, phase: Phase) {
    room.phase = phase;
    room.phaseStartedAt = Date.now();
    const timings = room.demo ? demo : normal;
    if (phase === "lobby" || phase === "role" || phase === "finished") {
      clearTimeout(room.timer);
      room.timer = undefined;
      room.deadline = null;
    } else this.schedule(room, room.phaseStartedAt + timings[phase]);
  }

  private schedule(room: Room, deadline: number) {
    clearTimeout(room.timer);
    room.deadline = deadline;
    room.timer = setTimeout(
      () => {
        room.timer = undefined;
        this.catchUp(room);
      },
      Math.max(0, deadline - Date.now()),
    );
    room.timer.unref();
  }

  private catchUp(room: Room) {
    if (!room.deadline) return;
    if (Date.now() < room.deadline) {
      if (!room.timer) this.schedule(room, room.deadline);
      return;
    }
    if (room.phase === "scenario") this.phase(room, "action");
    else if (room.phase === "action") this.phase(room, "vote");
    else if (room.phase === "vote") {
      const players = this.players(room);
      room.reveal = resolveRound(
        players.map((player) => ({
          ...player,
          assignment: player.assignment!,
        })),
        room.cases[room.round - 1],
      );
      for (const change of room.reveal.changes) {
        const player = room.players.get(change.playerId)!;
        player.score += change.points;
        player.suspicions += players.filter(
          (other) => other.vote?.suspectId === player.id,
        ).length;
        player.chaos += Number(player.action?.kind === "chaos");
      }
      this.event(room, "Case " + room.round + " closed.");
      this.phase(room, "reveal");
    } else if (room.phase === "reveal") {
      if (room.round < 3) this.nextRound(room);
      else {
        room.report = finalReport(this.players(room));
        this.phase(room, "finished");
      }
    }
    this.publish(room);
  }
}
