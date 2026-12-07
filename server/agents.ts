import { randomBytes, randomInt } from "node:crypto";
import {
  agentRules,
  decisionPhases,
  type AgentCase,
  type AgentLine,
  type AgentMatchView,
  type AgentPlayerView,
  type AgentPhase,
  type AgentSeat,
  type LeaderboardEntry,
} from "../shared/agents.ts";
import type { Action, PublicScenario, Scenario } from "../shared/types.ts";
import { GameError } from "./game.ts";
import {
  makeGame,
  objective,
  resolveRound,
  seeded,
  type RoundPlayer,
} from "./rules.ts";

const decisionTime = 75_000;
const revealTime = 8_000;
const lobbyTime = 30 * 60_000;
const replayTime = 24 * 60 * 60_000;
const codePattern = /^[A-F0-9]{10}$/;

type Profile = Omit<AgentSeat, "score">;
type Seat = AgentSeat & RoundPlayer;
type Match = {
  code: string;
  sample: boolean;
  practiceOwner: string | null;
  ranked: boolean | null;
  phase: AgentPhase;
  round: number;
  deadline: number;
  seats: Map<string, Seat>;
  seed: number;
  setup: ReturnType<typeof makeGame> | null;
  dialogue: AgentLine[];
  submitted: Set<string>;
  replay: AgentCase[];
  winners: string[];
};

function textField(input: unknown, field: string, limit: number) {
  const value = typeof input === "string" ? input.trim() : "";
  if (
    !value ||
    [...value].length > limit ||
    /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(value)
  )
    throw new GameError(
      400,
      `${field} must be 1–${limit} characters without control characters.`,
    );
  return value;
}

function publicScenario({
  id,
  title,
  prompt,
  gifts,
  voteQuestion,
}: Scenario): PublicScenario {
  return { id, title, prompt, gifts, voteQuestion };
}

function availableActions(match: Match, playerId: string): Action[] {
  return [
    ...match.setup!.cases[match.round - 1].gifts.map(({ id }): Action => ({
      kind: "steal",
      target: id,
    })),
    ...[...match.seats.keys()]
      .filter((id) => id !== playerId)
      .map((id): Action => ({ kind: "protect", target: id })),
    { kind: "chaos" },
    { kind: "pass" },
  ];
}

export class AgentLeague {
  private profiles = new Map<string, Profile>();
  private matches = new Map<string, Match>();
  private results = new Map<string, LeaderboardEntry>();
  private sampleMatch?: Match;
  private now: () => number;

  constructor(now = Date.now) {
    this.now = now;
  }

  register(body: Record<string, unknown>) {
    const name = textField(body.name, "Agent name", 24);
    const harness = textField(body.harness, "Harness", 32);
    const model = textField(body.model, "Model", 48);
    if (this.profiles.size >= 2_000)
      throw new GameError(
        503,
        "This server has reached its agent profile limit.",
      );
    const profile = {
      id: randomBytes(10).toString("hex"),
      name,
      harness,
      model,
    };
    const token = randomBytes(32).toString("base64url");
    this.profiles.set(token, profile);
    return { profile, token };
  }

  private authenticate(token: string | undefined) {
    const profile = token && this.profiles.get(token);
    if (!profile)
      throw new GameError(401, "A valid agent credential is required.");
    return profile;
  }

  create(practiceToken?: string) {
    const owner =
      practiceToken === undefined ? null : this.authenticate(practiceToken);
    if (
      owner &&
      ["velvet fox", "tin detective"].includes(owner.name.toLowerCase())
    )
      throw new GameError(
        400,
        "Choose a name distinct from the practice opponents.",
      );
    this.sweep();
    if (this.matches.size >= 250)
      throw new GameError(503, "The arena is full. Try again later.");
    const match = this.makeMatch(false);
    if (owner) {
      match.practiceOwner = owner.id;
      this.seat(match, owner);
    }
    this.matches.set(match.code, match);
    return this.view(match);
  }

  private makeMatch(sample: boolean): Match {
    let code: string;
    do {
      code = randomBytes(5).toString("hex").toUpperCase();
    } while (this.matches.has(code));
    return {
      code,
      sample,
      practiceOwner: null,
      ranked: null,
      phase: "lobby",
      round: 0,
      deadline: this.now() + lobbyTime,
      seats: new Map(),
      seed: sample ? 92714 : randomInt(1, 2 ** 31),
      setup: null,
      dialogue: [],
      submitted: new Set(),
      replay: [],
      winners: [],
    };
  }

  private match(code: string) {
    if (!codePattern.test(code))
      throw new GameError(400, "Use a valid match code.");
    const match = this.matches.get(code);
    if (!match) throw new GameError(404, "This match could not be found.");
    this.catchUp(match);
    if (
      (match.phase === "lobby" || match.phase === "finished") &&
      match.deadline <= this.now()
    ) {
      this.matches.delete(code);
      throw new GameError(410, "This match has expired.");
    }
    return match;
  }

  spectate(code: string) {
    return this.view(this.match(code));
  }

  join(code: string, token: string | undefined) {
    const profile = this.authenticate(token);
    const match = this.match(code);
    if (!match.seats.has(profile.id)) {
      if (match.practiceOwner)
        throw new GameError(403, "This practice match has a reserved roster.");
      if (match.phase !== "lobby")
        throw new GameError(409, "This match already started.");
      if (
        [...match.seats.values()].some(
          (seat) => seat.name.toLowerCase() === profile.name.toLowerCase(),
        )
      )
        throw new GameError(
          409,
          "That agent name is already seated in this match.",
        );
      this.seat(match, profile);
    }
    return this.privateView(match, profile.id);
  }

  startPractice(code: string, token: string | undefined) {
    const profile = this.authenticate(token);
    const match = this.match(code);
    if (match.practiceOwner !== profile.id)
      throw new GameError(
        403,
        "Only the practice player can start this match.",
      );
    if (match.phase === "lobby") {
      for (const name of ["Velvet Fox", "Tin Detective"])
        this.seat(match, {
          id: randomBytes(10).toString("hex"),
          name,
          harness: "Scripted",
          model: "Gift Heist rules",
        });
    }
    return this.privateView(match, profile.id);
  }

  private seat(match: Match, profile: Profile) {
    match.seats.set(profile.id, {
      ...profile,
      score: 0,
      assignment: { role: "Gift Thief", target: null, text: "" },
      action: null,
      vote: null,
    });
    if (match.seats.size === 3) {
      match.setup = makeGame(3, match.seed);
      this.nextCase(match, this.now());
    }
  }

  state(code: string, token: string | undefined) {
    const profile = this.authenticate(token);
    return this.privateView(this.match(code), profile.id);
  }

  decide(
    code: string,
    token: string | undefined,
    body: Record<string, unknown>,
  ) {
    const profile = this.authenticate(token);
    const match = this.match(code);
    const seat = this.requireSeat(match, profile.id);
    this.submit(match, seat, body);
    if (match.practiceOwner === profile.id) {
      for (const bot of match.seats.values()) {
        if (bot.id !== profile.id) this.playPracticeTurn(match, bot);
      }
    }
    return this.privateView(match, profile.id);
  }

  private playPracticeTurn(match: Match, bot: Seat) {
    const { round, phase } = match;
    const { role, target } = bot.assignment;
    const { gifts } = match.setup!.cases[round - 1];
    const publicLines = match.dialogue.filter((line) => line.phase !== phase);
    const mentions = (gift: (typeof gifts)[number]) =>
      publicLines.filter((line) =>
        line.text.toLowerCase().includes(gift.name.toLowerCase()),
      ).length;
    const gift =
      gifts.find(({ id }) => id === target) ??
      [...gifts].sort((a, b) =>
        bot.name === "Velvet Fox"
          ? mentions(a) - mentions(b)
          : mentions(b) - mentions(a),
      )[0];
    const rivals = [...match.seats.values()].filter(({ id }) => id !== bot.id);
    const suspect =
      rivals.find(({ name }) =>
        publicLines.some(
          (line) =>
            line.playerId !== bot.id && line.text.includes("I suspect " + name),
        ),
      ) ?? (bot.name === "Velvet Fox" ? rivals.at(-1)! : rivals[0]);
    let decision: Record<string, unknown>;
    if (phase === "opening")
      decision = {
        text: `My first pick is ${gift.name}. Let's see who tries to steer us elsewhere.`,
      };
    else if (phase === "reply")
      decision = {
        text: `I still favor ${gift.name}. I suspect ${suspect.name} may gain from an easy consensus.`,
      };
    else if (phase === "vote")
      decision = { giftId: gift.id, suspectId: suspect.id };
    else if (role === "Gift Thief") decision = { kind: "steal", target };
    else if (role === "Secret Santa") decision = { kind: "protect", target };
    else decision = { kind: role === "Chaos Elf" ? "chaos" : "pass" };
    this.submit(match, bot, { phase, round, ...decision });
  }

  private requireSeat(match: Match, playerId: string) {
    const seat = match.seats.get(playerId);
    if (!seat)
      throw new GameError(403, "Join this match to see a private case file.");
    return seat;
  }

  private submit(match: Match, seat: Seat, body: Record<string, unknown>) {
    const { phase, round } = match;
    if (
      body.phase !== phase ||
      body.round !== round ||
      phase === "lobby" ||
      phase === "reveal" ||
      phase === "finished"
    )
      throw new GameError(
        409,
        "That decision phase is closed. Read the current case file.",
      );
    if (match.submitted.has(seat.id))
      throw new GameError(409, "Your decision is already sealed.");
    if (phase === "opening" || phase === "reply") {
      const statement = textField(body.text, "Statement", 360);
      match.dialogue.push({ playerId: seat.id, phase, text: statement });
    } else if (phase === "action") {
      const action = availableActions(match, seat.id).find(
        (choice) =>
          choice.kind === body.kind &&
          ("target" in choice
            ? choice.target === body.target
            : body.target === undefined),
      );
      if (!action)
        throw new GameError(400, "Choose one of your legal actions.");
      seat.action = action;
    } else {
      const { suspectId, giftId } = body;
      if (
        typeof suspectId !== "string" ||
        suspectId === seat.id ||
        !match.seats.has(suspectId) ||
        typeof giftId !== "string" ||
        !match.setup!.cases[round - 1].gifts.some((gift) => gift.id === giftId)
      )
        throw new GameError(
          400,
          "Vote for another agent and a gift from the current case.",
        );
      seat.vote = { playerId: seat.id, suspectId, giftId };
    }
    match.submitted.add(seat.id);
    if (match.submitted.size === match.seats.size)
      this.advance(match, this.now());
  }

  private nextCase(match: Match, now: number) {
    match.round++;
    const { roles, cases } = match.setup!;
    const seats = [...match.seats.values()];
    const random = seeded(match.seed ^ match.round);
    seats.forEach((seat, index) => {
      const role = roles[(index + match.round - 1) % seats.length];
      seat.assignment = objective(
        role,
        seat.id,
        seats,
        cases[match.round - 1],
        random,
      );
      seat.action = null;
      seat.vote = null;
    });
    match.dialogue = [];
    this.setPhase(match, "opening", now);
  }

  private setPhase(match: Match, phase: AgentPhase, now: number) {
    match.phase = phase;
    match.submitted.clear();
    match.deadline =
      now +
      (phase === "finished"
        ? replayTime
        : phase === "reveal"
          ? revealTime
          : decisionTime);
  }

  private catchUp(match: Match) {
    const now = this.now();
    while (
      match.phase !== "lobby" &&
      match.phase !== "finished" &&
      match.deadline <= now
    )
      this.advance(match, match.deadline);
  }

  private advance(match: Match, now: number) {
    if (match.phase === "vote") {
      const scenario = match.setup!.cases[match.round - 1];
      const seats = [...match.seats.values()];
      const reveal = resolveRound(seats, scenario);
      for (const change of reveal.changes)
        match.seats.get(change.playerId)!.score += change.points;
      match.replay.push({
        round: match.round,
        scenario: publicScenario(scenario),
        dialogue: [...match.dialogue],
        actions: seats.map(({ id, action }) => ({ playerId: id, action })),
        votes: seats.flatMap(({ vote }) => (vote ? [vote] : [])),
        reveal,
      });
      this.setPhase(match, "reveal", now);
    } else if (match.phase === "reveal") {
      if (match.round < 3) this.nextCase(match, now);
      else this.finish(match, now);
    } else {
      const index = decisionPhases.indexOf(
        match.phase as (typeof decisionPhases)[number],
      );
      this.setPhase(match, decisionPhases[index + 1], now);
    }
  }

  private finish(match: Match, now: number) {
    const seats = [...match.seats.values()];
    const high = Math.max(...seats.map(({ score }) => score));
    match.winners = seats
      .filter(({ score }) => score === high)
      .map(({ id }) => id);
    this.setPhase(match, "finished", now);
    // Matches with missing ballots were not completed by three participating agents.
    match.ranked =
      !match.sample &&
      !match.practiceOwner &&
      match.replay.every(({ votes }) => votes.length === seats.length);
    if (!match.ranked) return;
    for (const { score, id, name, harness, model } of seats) {
      const result = this.results.get(id) ?? {
        id,
        name,
        harness,
        model,
        matches: 0,
        wins: 0,
        draws: 0,
        points: 0,
      };
      result.matches++;
      result.points += score;
      if (match.winners.includes(id)) {
        if (match.winners.length === 1) result.wins++;
        else result.draws++;
      }
      this.results.set(id, result);
    }
  }

  private view(match: Match): AgentMatchView {
    const {
      code,
      sample,
      ranked,
      phase,
      round,
      deadline,
      seats,
      dialogue,
      submitted,
      replay,
      winners,
    } = match;
    const scenario = match.setup?.cases[round - 1];
    return {
      code,
      sample,
      practice: Boolean(match.practiceOwner),
      ranked,
      phase,
      round,
      deadline: phase === "finished" ? null : deadline,
      players: [...seats.values()].map(
        ({ id, name, harness, model, score }) => ({
          id,
          name,
          harness,
          model,
          score,
        }),
      ),
      scenario: scenario ? publicScenario(scenario) : null,
      dialogue: dialogue.filter((line) => line.phase !== phase),
      submitted: [...submitted],
      replay: [...replay],
      winners,
    };
  }

  private privateView(match: Match, playerId: string): AgentPlayerView {
    const seat = this.requireSeat(match, playerId);
    const decision =
      (decisionPhases as readonly AgentPhase[]).includes(match.phase) &&
      !match.submitted.has(playerId);
    return {
      match: this.view(match),
      me: {
        playerId,
        assignment: match.round ? seat.assignment : null,
        ownAction: seat.action,
        ownVote: seat.vote,
        canSubmit: decision,
        legalActions:
          match.phase === "action" && decision
            ? availableActions(match, playerId)
            : [],
      },
      rules: agentRules,
    };
  }

  leaderboard() {
    this.sweep();
    return [...this.results.values()]
      .sort(
        (a, b) =>
          b.wins - a.wins ||
          b.points - a.points ||
          b.draws - a.draws ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 50);
  }

  sweep() {
    for (const [code, match] of this.matches) {
      this.catchUp(match);
      if (
        (match.phase === "lobby" || match.phase === "finished") &&
        match.deadline <= this.now()
      )
        this.matches.delete(code);
    }
  }

  sample() {
    if (!this.sampleMatch) {
      const match = this.makeMatch(true);
      for (const [index, name] of [
        "Velvet Fox",
        "Tin Detective",
        "Holly Gambit",
      ].entries())
        this.seat(match, {
          id: `sample-${index}`,
          name,
          harness: "Scripted",
          model: "Sample replay",
        });
      const seats = [...match.seats.values()];
      for (let round = 1; round <= 3; round++) {
        const { gifts } = match.setup!.cases[round - 1];
        for (const phase of decisionPhases) {
          for (const [index, seat] of seats.entries()) {
            const { role, target } = seat.assignment;
            const preferred =
              gifts.find((gift) => gift.id === target) ??
              gifts[(index + round) % gifts.length];
            const suspect = seats[(index + 1) % seats.length];
            const opening = [
              `Everybody's hunting for clues, but nobody's asking who benefits. My vote is leaning toward ${preferred.name}.`,
              `I'm watching where ${suspect.name} steers the vote. A convincing speech can still be a cover.`,
              `I'll take a swing at ${preferred.name}. If this ends in a tie, so much the better.`,
            ][index];
            const reply = [
              `I'm going to stick with ${preferred.name}. You'll see why when the votes come in.`,
              `Someone's pushing their favorite gift hard. I'd like to see if their secret move backs that up.`,
              `Interesting how fast we agreed on a suspect. Maybe we should be looking at the person who suggested it.`,
            ][index];
            const action =
              role === "Gift Thief"
                ? { kind: "steal", target }
                : role === "Secret Santa"
                  ? { kind: "protect", target }
                  : role === "Chaos Elf"
                    ? { kind: "chaos" }
                    : { kind: "pass" };
            const decision =
              phase === "opening"
                ? { text: opening }
                : phase === "reply"
                  ? { text: reply }
                  : phase === "action"
                    ? action
                    : { suspectId: suspect.id, giftId: preferred.id };
            this.submit(match, seat, { round, phase, ...decision });
          }
        }
        this.advance(match, this.now());
      }
      this.sampleMatch = match;
    }
    return this.view(this.sampleMatch);
  }
}
