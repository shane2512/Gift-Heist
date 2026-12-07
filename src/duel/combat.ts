export type Element = "Flame" | "Frost" | "Grove";
type Status = "Scorched" | "Chilled" | "Rooted";

export const fighters = {
  fox: {
    name: "Candle Fox",
    style: "Flame striker",
    element: "Flame",
    hp: 94,
    speed: 18,
    strike: 19,
    burst: 30,
    attack: "Ember Swipe",
    signature: "Lantern Rush",
    status: "Scorched",
  },
  yeti: {
    name: "Frost Yeti",
    style: "Frost guardian",
    element: "Frost",
    hp: 114,
    speed: 10,
    strike: 16,
    burst: 27,
    attack: "Snow Punch",
    signature: "Glacier Crash",
    status: "Chilled",
  },
  stag: {
    name: "Holly Stag",
    style: "Grove duelist",
    element: "Grove",
    hp: 102,
    speed: 14,
    strike: 17,
    burst: 28,
    attack: "Briar Kick",
    signature: "Holly Stampede",
    status: "Rooted",
  },
} as const;
export type Fighter = keyof typeof fighters;
export const fighterKeys = Object.keys(fighters) as Fighter[];
export const strengths: Record<Element, Element> = {
  Flame: "Grove",
  Grove: "Frost",
  Frost: "Flame",
};
export const conditions: Record<Status, string> = {
  Scorched: "Lose 5 HP at the end of a turn",
  Chilled: "Reduced Speed",
  Rooted: "Cannot voluntarily switch",
};
export const difficulties = {
  easy: {
    name: "Easy",
    description: "Lighter hits and simple move choices",
    damage: 0.74,
    winXP: 55,
    lossXP: 15,
  },
  medium: {
    name: "Medium",
    description: "Uses type advantages and signature moves",
    damage: 0.91,
    winXP: 80,
    lossXP: 25,
  },
  hard: {
    name: "Hard",
    description: "Swaps into favorable matchups and guards charged hits",
    damage: 1,
    winXP: 120,
    lossXP: 35,
  },
} as const;
export type Difficulty = keyof typeof difficulties;
export type Move =
  "attack" | "quick" | "guard" | "burst" | "switch" | "extract";
export type Outcome = "win" | "loss" | "draw";
export type Side = "player" | "bot";
export type FighterState = {
  fighter: Fighter;
  hp: number;
  energy: number;
  status: { kind: Status; turns: number } | null;
};
type Crew = { active: FighterState; reserve: FighterState };
export type Field = Record<Side, Crew>;
export type Gift = {
  seals: number;
  carrier: Side | null;
  extracted: Side | null;
};
export type Beat = {
  text: string;
  field: Field;
  gift: Gift;
  actor: Side;
  effect: "hit" | "guard" | "swap" | "status";
  damage?: number;
  element?: Element;
  detail?: "signature" | "seal" | "claim" | "drop" | "extract" | "faint";
};
export type Battle = {
  id: string;
  lead: Fighter;
  difficulty: Difficulty;
  turn: number;
  field: Field;
  gift: Gift;
  beats: Beat[];
  outcome: Outcome | null;
};
export const maxEnergy = 4;
export const burstCost = 3;
export const turnLimit = 30;
const priority: Record<Move, number> = {
  switch: 3,
  guard: 2,
  quick: 1,
  attack: 0,
  burst: 0,
  extract: -1,
};

export function matchup(attacker: Fighter, defender: Fighter) {
  const a = fighters[attacker].element;
  const d = fighters[defender].element;
  return strengths[a] === d ? 1.5 : strengths[d] === a ? 0.67 : 1;
}

function fighterState(fighter: Fighter): FighterState {
  return { fighter, hp: fighters[fighter].hp, energy: 1, status: null };
}

export function newBattle(
  id: string,
  lead: Fighter,
  reserve: Fighter,
  difficulty: Difficulty,
  random = Math.random,
  encounter?: Fighter,
): Battle {
  const choices = fighterKeys.filter((key) => key !== lead);
  const opponent = encounter ?? choices[Math.floor(random() * choices.length)];
  return {
    id,
    lead,
    difficulty,
    turn: 0,
    beats: [],
    outcome: null,
    gift: { seals: 2, carrier: null, extracted: null },
    field: {
      player: { active: fighterState(lead), reserve: fighterState(reserve) },
      bot: {
        active: fighterState(opponent),
        reserve: fighterState(choices.find((key) => key !== opponent)!),
      },
    },
  };
}

export function canUse(crew: Crew, move: Exclude<Move, "extract">) {
  if (move === "switch")
    return crew.reserve.hp > 0 && crew.active.status?.kind !== "Rooted";
  if (move === "burst") return crew.active.energy >= burstCost;
  return true;
}

export function canExtract(field: Field, gift: Gift, side: Side) {
  return (
    gift.carrier === side &&
    !gift.extracted &&
    field[side].active.hp > 0 &&
    canUse(field[side], "switch")
  );
}

export function botMove(battle: Battle, random = Math.random): Move {
  const { bot, player } = battle.field;
  const roll = random();
  const current = bot.active;
  const rival = player.active;
  const advantage = matchup(current.fighter, rival.fighter);
  const canBurst = canUse(bot, "burst");
  if (canExtract(battle.field, battle.gift, "bot")) return "extract";
  if (battle.gift.carrier === "player" && advantage > 1)
    return canBurst ? "burst" : "attack";
  if (battle.difficulty === "easy") {
    if (canBurst && roll < 0.32) return "burst";
    return roll > 0.88 ? "guard" : roll > 0.74 ? "quick" : "attack";
  }
  if (battle.difficulty === "hard") {
    if (rival.hp <= 10 && current.hp > 0) return "quick";
    if (
      canUse(bot, "switch") &&
      advantage < 1 &&
      matchup(bot.reserve.fighter, rival.fighter) > 1 &&
      roll < 0.72
    )
      return "switch";
    if (rival.energy >= burstCost && current.energy < burstCost && roll < 0.53)
      return "guard";
  }
  if (canBurst && (advantage >= 1 || roll < 0.48)) return "burst";
  if (advantage < 1) return "quick";
  return roll > 0.87 && current.energy < 2 ? "guard" : "attack";
}

export function moveName(fighter: Fighter, move: Move) {
  const kit = fighters[fighter];
  return {
    attack: kit.attack,
    quick: "Quick Strike",
    burst: kit.signature,
    guard: "Brace",
    switch: "Switch",
    extract: "Extract gift",
  }[move];
}

const opponentOf = (side: Side): Side => (side === "player" ? "bot" : "player");
const speed = (state: FighterState) =>
  fighters[state.fighter].speed - (state.status?.kind === "Chilled" ? 9 : 0);

export function playTurn(
  battle: Battle,
  playerMove: Move,
  random = Math.random,
): Battle {
  if (
    battle.outcome ||
    !(playerMove === "extract"
      ? canExtract(battle.field, battle.gift, "player")
      : canUse(battle.field.player, playerMove))
  )
    return battle;
  const choices = { player: playerMove, bot: botMove(battle, random) };
  let field = battle.field;
  let gift = battle.gift;
  const beats: Beat[] = [];
  const guarding = new Set<Side>();
  const newStatuses = new Set<Side>();
  const setCrew = (side: Side, crew: Crew) => {
    field = { ...field, [side]: crew };
  };
  const setActive = (side: Side, active: FighterState) =>
    setCrew(side, { ...field[side], active });
  const narrate = (
    actor: Side,
    effect: Beat["effect"],
    text: string,
    extras: Pick<Beat, "damage" | "element" | "detail"> = {},
  ) => beats.push({ actor, effect, text, field, gift, ...extras });
  const dropGift = (side: Side) => {
    if (gift.carrier !== side) return;
    gift = { ...gift, carrier: null };
    narrate(
      side,
      "status",
      fighters[field[side].active.fighter].name + " dropped the gift!",
      { detail: "drop" },
    );
  };
  const switchIn = (side: Side) => {
    const { active, reserve } = field[side];
    setCrew(side, { active: reserve, reserve: active });
    narrate(
      side,
      "swap",
      (side === "player" ? "You sent out " : "The bot sent out ") +
        fighters[reserve.fighter].name +
        "!",
    );
  };
  const order: Side[] = ["player", "bot"];
  const priorityGap = priority[choices.player] - priority[choices.bot];
  const speedGap = speed(field.player.active) - speed(field.bot.active);
  if ((priorityGap || speedGap || (battle.turn % 2 === 0 ? 1 : -1)) < 0)
    order.reverse();

  for (const side of order) {
    const move = choices[side];
    const actor = field[side].active;
    const kit = fighters[actor.fighter];
    if (!actor.hp || move === "extract") continue;
    if (move === "switch") {
      dropGift(side);
      switchIn(side);
      continue;
    }
    if (move === "guard") {
      guarding.add(side);
      setActive(side, {
        ...actor,
        energy: Math.min(maxEnergy, actor.energy + 2),
      });
      narrate(side, "guard", kit.name + " braced for the next hit.");
      continue;
    }
    const targetSide = opponentOf(side);
    const target = field[targetSide].active;
    const advantage =
      move === "quick" ? 1 : matchup(actor.fighter, target.fighter);
    const base =
      move === "quick" ? 10 : move === "burst" ? kit.burst : kit.strike;
    const damage = Math.round(
      base *
        advantage *
        (guarding.has(targetSide) ? 0.4 : 1) *
        (side === "bot" ? difficulties[battle.difficulty].damage : 1),
    );
    const hp = Math.max(0, target.hp - damage);
    const afflict = move === "burst" && !guarding.has(targetSide) && hp > 0;
    setActive(side, {
      ...actor,
      energy: Math.min(
        maxEnergy,
        actor.energy + (move === "burst" ? -burstCost : 1),
      ),
    });
    setActive(targetSide, {
      ...target,
      hp,
      status: afflict ? { kind: kit.status, turns: 2 } : target.status,
    });
    if (afflict) newStatuses.add(targetSide);
    const note =
      advantage > 1 ? " Strong matchup!" : advantage < 1 ? " Resisted." : "";
    const status = afflict
      ? " " +
        fighters[target.fighter].name +
        " is " +
        kit.status.toLowerCase() +
        "."
      : "";
    narrate(
      side,
      "hit",
      kit.name +
        " used " +
        moveName(actor.fighter, move) +
        " for " +
        damage +
        " damage." +
        note +
        status,
      {
        damage,
        element: move === "quick" ? undefined : kit.element,
        detail: move === "burst" ? "signature" : undefined,
      },
    );
    if (
      gift.carrier === targetSide &&
      (!hp || (advantage > 1 && !guarding.has(targetSide)))
    ) {
      gift = { ...gift, carrier: side };
      narrate(
        side,
        "status",
        kit.name + " knocked the gift loose and grabbed it!",
        { detail: "claim" },
      );
    } else if (!gift.carrier) {
      if (gift.seals > 0 && (advantage > 1 || move === "burst")) {
        gift = { ...gift, seals: gift.seals - 1 };
        if (gift.seals)
          narrate(side, "status", kit.name + " broke a seal. One remains.", {
            detail: "seal",
          });
      }
      if (!gift.seals) {
        gift = { ...gift, carrier: side };
        narrate(side, "status", kit.name + " grabbed the gift!", {
          detail: "claim",
        });
      }
    }
  }

  for (const side of order) {
    const active = field[side].active;
    if (!active.hp || !active.status || newStatuses.has(side)) continue;
    const { kind, turns } = active.status;
    const hp = Math.max(0, active.hp - (kind === "Scorched" ? 5 : 0));
    setActive(side, {
      ...active,
      hp,
      status: turns === 1 ? null : { kind, turns: turns - 1 },
    });
    if (kind === "Scorched")
      narrate(
        side,
        "status",
        fighters[active.fighter].name +
          " took " +
          (active.hp - hp) +
          " scorch damage.",
        { damage: active.hp - hp, element: "Flame" },
      );
  }
  for (const side of order) {
    if (choices[side] !== "extract") continue;
    if (canExtract(field, gift, side)) {
      gift = { ...gift, extracted: side };
      narrate(
        side,
        "swap",
        fighters[field[side].active.fighter].name +
          " passed the gift to " +
          fighters[field[side].reserve.fighter].name +
          " and escaped!",
        { detail: "extract" },
      );
    } else {
      narrate(
        side,
        "status",
        (side === "player" ? "Your" : "The rival’s") +
          " extraction was stopped!",
      );
    }
  }
  for (const side of order) {
    const { active, reserve } = field[side];
    if (active.hp) continue;
    dropGift(side);
    narrate(side, "status", fighters[active.fighter].name + " fainted.", {
      detail: "faint",
    });
    if (reserve.hp) switchIn(side);
  }

  const turn = battle.turn + 1;
  const health = (crew: Crew) =>
    (crew.active.hp + crew.reserve.hp) /
    (fighters[crew.active.fighter].hp + fighters[crew.reserve.fighter].hp);
  const a = health(field.player);
  const b = health(field.bot);
  const outcome = gift.extracted
    ? gift.extracted === "player"
      ? "win"
      : "loss"
    : !a || !b || turn >= turnLimit
      ? a === b
        ? "draw"
        : a > b
          ? "win"
          : "loss"
      : null;
  return { ...battle, field, gift, beats, turn, outcome };
}
