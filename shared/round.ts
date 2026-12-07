import type { Action, PublicVote, Reveal, Role, Scenario } from "./types.ts";

export interface Assignment {
  role: Role;
  target: string | null;
  text: string;
}
export interface RoundPlayer {
  id: string;
  name: string;
  assignment: Assignment;
  action: Action | null;
  vote: PublicVote | null;
}

export function giftName(scenario: Scenario, id: string) {
  return scenario.gifts.find((gift) => gift.id === id)!.name;
}

export function actionLabel(
  action: Action | null,
  scenario: Scenario,
  players: { id: string; name: string }[],
) {
  if (action?.kind === "steal")
    return "Tried to steal " + giftName(scenario, action.target);
  if (action?.kind === "protect")
    return (
      "Protected " + players.find((player) => player.id === action.target)!.name
    );
  if (action?.kind === "chaos") return "Boosted the wildest gift";
  return action ? "Played innocent" : "Sat this one out";
}

function leaders(ids: string[], votes: string[]) {
  if (!votes.length) return [];
  const totals = ids.map((id) => ({
    id,
    count: votes.filter((vote) => vote === id).length,
  }));
  const high = Math.max(...totals.map((entry) => entry.count));
  return totals
    .filter((entry) => entry.count === high)
    .map((entry) => entry.id);
}

export function resolveRound(
  players: RoundPlayer[],
  scenario: Scenario,
): Reveal {
  const giftIds = scenario.gifts.map((gift) => gift.id);
  const giftVotes = players.flatMap((player) =>
    player.vote ? [player.vote.giftId] : [],
  );
  const popular = leaders(giftIds, giftVotes);
  const chaos = players.filter(
    (player) => player.action?.kind === "chaos",
  ).length;
  const boosted = leaders(
    giftIds,
    giftVotes.concat(Array<string>(chaos).fill(scenario.wildest)),
  );
  const giftId = boosted.includes(scenario.wildest)
    ? scenario.wildest
    : (boosted[0] ?? giftIds[0]);
  const suspects = leaders(
    players.map((player) => player.id),
    players.flatMap((player) => (player.vote ? [player.vote.suspectId] : [])),
  );
  const suspect =
    suspects.length === 1
      ? players.find((player) => player.id === suspects[0])
      : undefined;
  const shielded =
    suspect &&
    players.some(
      (player) =>
        player.action?.kind === "protect" &&
        player.action.target === suspect.id,
    );
  const suspectId = suspect && !shielded ? suspect.id : null;
  const thieves = players.filter(
    (player) =>
      player.action?.kind === "steal" &&
      player.action.target === giftId &&
      player.id !== suspectId,
  );
  const recipientId = thieves.length === 1 ? thieves[0].id : null;
  const evidence = [
    giftName(scenario, giftId) +
      " won with " +
      giftVotes.filter((id) => id === giftId).length +
      " public vote(s)" +
      (giftId === scenario.wildest && chaos
        ? " and " + chaos + " chaos boost(s)."
        : "."),
    shielded
      ? suspect.name + " was protected from the blame."
      : suspect
        ? suspect.name + " caught the blame and couldn't keep the gift."
        : suspects.length > 1
          ? "The suspect vote tied. Nobody caught the blame."
          : "Nobody cast a suspect vote.",
    recipientId
      ? thieves[0].name + " got away with the gift."
      : thieves.length > 1
        ? "Multiple players grabbed the gift. Nobody got away with it."
        : "The gift stayed on the evidence table.",
  ];
  const changes = players.map((player) => {
    const { role, target } = player.assignment;
    const success = {
      "Gift Thief": recipientId === player.id && giftId === target,
      "Secret Santa": suspectId !== target,
      "Chaos Elf":
        popular.length > 1 ||
        suspects.length > 1 ||
        giftId === scenario.wildest,
      Grinch: giftId === target,
    }[role];
    return {
      playerId: player.id,
      role,
      points: success ? 2 : 0,
      action: actionLabel(player.action, scenario, players),
    };
  });
  return {
    giftId,
    suspectId,
    recipientId,
    evidence,
    narrator: scenario.narrator,
    changes,
  };
}
