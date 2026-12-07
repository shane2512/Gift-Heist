import {
  difficulties,
  fighters,
  type Battle,
  type Difficulty,
  type Fighter,
  type Outcome,
} from "./combat.ts";

export type Result = {
  id: string;
  outcome: Outcome;
  difficulty: Difficulty;
  fighter: Fighter;
  xp: number;
  turns: number;
};
export const progressKey = "gift-heist:duel-progress";
const outcomes = ["win", "loss", "draw"] as const;

function fresh() {
  return {
    version: 1 as const,
    xp: 0,
    streak: 0,
    bestStreak: 0,
    counts: {
      easy: { win: 0, loss: 0, draw: 0 },
      medium: { win: 0, loss: 0, draw: 0 },
      hard: { win: 0, loss: 0, draw: 0 },
    },
    recent: [] as Result[],
  };
}
export type Progress = ReturnType<typeof fresh>;

export function loadProgress(raw: string | null): Progress {
  const progress = fresh();
  if (!raw) return progress;
  try {
    const saved = JSON.parse(raw) as Partial<Progress> | null;
    if (saved?.version !== 1) return progress;
    const clean = (value: unknown) =>
      typeof value === "number" && Number.isSafeInteger(value) && value >= 0
        ? value
        : 0;
    progress.xp = clean(saved.xp);
    progress.streak = clean(saved.streak);
    progress.bestStreak = Math.max(clean(saved.bestStreak), progress.streak);
    for (const key of Object.keys(difficulties) as Difficulty[]) {
      for (const outcome of outcomes)
        progress.counts[key][outcome] = clean(saved.counts?.[key]?.[outcome]);
    }
    if (Array.isArray(saved.recent))
      progress.recent = saved.recent
        .filter(
          (entry) =>
            entry &&
            typeof entry.id === "string" &&
            outcomes.includes(entry.outcome) &&
            Object.hasOwn(difficulties, entry.difficulty) &&
            Object.hasOwn(fighters, entry.fighter) &&
            clean(entry.xp) > 0 &&
            clean(entry.turns) > 0,
        )
        .slice(0, 8);
  } catch {
    return fresh();
  }
  return progress;
}

export function recordResult(progress: Progress, battle: Battle): Progress {
  if (
    !battle.outcome ||
    progress.recent.some((result) => result.id === battle.id)
  )
    return progress;
  const rewards = difficulties[battle.difficulty];
  const xp =
    battle.outcome === "win"
      ? rewards.winXP
      : battle.outcome === "draw"
        ? Math.floor((rewards.winXP + rewards.lossXP) / 2)
        : rewards.lossXP;
  const streak = battle.outcome === "win" ? progress.streak + 1 : 0;
  const result: Result = {
    id: battle.id,
    outcome: battle.outcome,
    difficulty: battle.difficulty,
    fighter: battle.lead,
    xp,
    turns: battle.turn,
  };
  return {
    ...progress,
    xp: progress.xp + xp,
    streak,
    bestStreak: Math.max(streak, progress.bestStreak),
    counts: {
      ...progress.counts,
      [battle.difficulty]: {
        ...progress.counts[battle.difficulty],
        [result.outcome]:
          progress.counts[battle.difficulty][result.outcome] + 1,
      },
    },
    recent: [result, ...progress.recent].slice(0, 8),
  };
}

export function levelAt(xp: number) {
  return { level: Math.floor(xp / 100) + 1, current: xp % 100, next: 100 };
}
