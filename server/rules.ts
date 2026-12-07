import type { Report, Role, Scenario } from "../shared/types.ts";
import { giftName, type Assignment } from "../shared/round.ts";
import { scenarios } from "../shared/scenarios.ts";

export { resolveRound, type RoundPlayer } from "../shared/round.ts";

export function seeded(seed: number) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1));
    [result[i], result[other]] = [result[other], result[i]];
  }
  return result;
}

export function makeGame(count: number, seed: number) {
  const random = seeded(seed);
  const roles: Role[] = ["Gift Thief"];
  for (const role of shuffle<Role>(
    ["Secret Santa", "Chaos Elf", "Grinch"],
    random,
  ).slice(0, count - 1))
    roles.push(role);
  while (roles.length < count)
    roles.push(
      shuffle<Role>(
        ["Gift Thief", "Secret Santa", "Chaos Elf", "Grinch"],
        random,
      )[0],
    );
  // Remap identities after shuffling so the public IDs cannot give away gift attributes.
  const cases = shuffle(scenarios, random)
    .slice(0, 3)
    .map((scenario) => {
      const gifts = shuffle(scenario.gifts, random);
      const ids = ["ribbon", "bow", "tag"];
      return {
        ...scenario,
        gifts: gifts.map((gift, index) => ({ ...gift, id: ids[index] })),
        leastLoved:
          ids[gifts.findIndex((gift) => gift.id === scenario.leastLoved)],
        wildest: ids[gifts.findIndex((gift) => gift.id === scenario.wildest)],
      };
    });
  return { roles: shuffle(roles, random), cases };
}

export function objective(
  role: Role,
  self: string,
  players: { id: string; name: string }[],
  scenario: Scenario,
  random: () => number,
): Assignment {
  switch (role) {
    case "Gift Thief": {
      const gift = shuffle(scenario.gifts, random)[0];
      return {
        role,
        target: gift.id,
        text:
          "Get " +
          gift.name +
          " delivered to you. Steal it and persuade everyone to vote for it.",
      };
    }
    case "Secret Santa": {
      const player = shuffle(
        players.filter((player) => player.id !== self),
        random,
      )[0];
      return {
        role,
        target: player.id,
        text:
          "Keep " +
          player.name +
          " from catching the blame. Your protection can clear them even if the vote names them.",
      };
    }
    case "Chaos Elf":
      return {
        role,
        target: scenario.wildest,
        text:
          "Force a tie in either vote or get " +
          giftName(scenario, scenario.wildest) +
          ", the wildest gift, to win.",
      };
    case "Grinch":
      return {
        role,
        target: scenario.leastLoved,
        text:
          "Make " +
          giftName(scenario, scenario.leastLoved) +
          ", the least-loved gift, win the gift vote.",
      };
  }
}

export function finalReport(
  players: { id: string; score: number; suspicions: number; chaos: number }[],
): Report {
  const best = (key: "score" | "suspicions" | "chaos") => {
    const high = Math.max(...players.map((player) => player[key]));
    return players
      .filter((player) => player[key] === high)
      .map((player) => player.id);
  };
  return {
    winners: best("score"),
    awards: [
      { title: "Mastermind", playerIds: best("score") },
      ...(players.some((player) => player.suspicions)
        ? [{ title: "Professional Suspect", playerIds: best("suspicions") }]
        : []),
      ...(players.some((player) => player.chaos)
        ? [{ title: "Human Plot Twist", playerIds: best("chaos") }]
        : []),
      ...(players.every((player) => !player.chaos)
        ? [
            {
              title: "Plausible Deniability",
              playerIds: players.map((player) => player.id),
            },
          ]
        : []),
    ],
  };
}
