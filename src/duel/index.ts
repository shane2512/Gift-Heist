import "./duel.css";
import { paintScene } from "./art.ts";
import { DuelAudio } from "./audio.ts";
import {
  newBattle,
  playTurn,
  type Battle,
  type Beat,
  type Difficulty,
  type Fighter,
  type Move,
} from "./combat.ts";
import { loadProgress, progressKey, recordResult } from "./progress.ts";
import { arenaView, duelHeader, statsView } from "./view.ts";
import {
  camp,
  directions,
  encounterAt,
  paintTrail,
  step,
  trailView,
} from "./trail.ts";

const root = document.querySelector<HTMLElement>("#app")!;
const audio = new DuelAudio();
let fighter: Fighter = "fox";
let reserve: Fighter = "stag";
let difficulty: Difficulty = "medium";
let battle: Battle | null = null;
let beat: Beat | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let canSave = true;
let position = camp;
let encountered: Fighter | undefined;

function savedProgress() {
  try {
    return loadProgress(localStorage.getItem(progressKey));
  } catch {
    canSave = false;
    return loadProgress(null);
  }
}
let progress = savedProgress();

function arenaVisible() {
  return location.hash !== "#stats" && location.hash !== "#trail";
}

function render(focus?: string) {
  const stats = location.hash === "#stats";
  const trail = location.hash === "#trail";
  root.innerHTML =
    duelHeader(progress, stats, trail, audio.enabled) +
    (stats
      ? statsView(progress, canSave)
      : trail
        ? trailView(position, Boolean(battle && (!battle.outcome || beat)))
        : arenaView(fighter, reserve, difficulty, battle, progress, beat)) +
    '<footer class="duel-footer"><a href="/?classic=1">Classic party game</a></footer>';
  paintScene(root);
  if (trail) paintTrail(root, position);
  if (focus) {
    const element = root.querySelector<HTMLElement>(focus);
    if (element) {
      if (!element.matches("button, a")) element.tabIndex = -1;
      element.focus({ preventScroll: true });
    }
  }
}

function openBattle() {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
    part.toString(16).padStart(8, "0"),
  ).join("");
  battle = newBattle(
    id,
    fighter,
    reserve,
    difficulty,
    Math.random,
    encountered,
  );
  beat = null;
  audio.play("start");
  render('[data-move="attack"]');
}

function finishPlayback(skipped = false) {
  clearTimeout(timer);
  if (skipped) audio.stop();
  beat = null;
  if (battle?.outcome && arenaVisible()) audio.play(battle.outcome);
  render(
    location.hash === "#stats"
      ? undefined
      : battle?.outcome
        ? "#duel-result-heading"
        : '[data-move="attack"]',
  );
}

function playSequence(index = 0) {
  beat = battle?.beats[index] ?? null;
  if (!beat) return finishPlayback();
  if (arenaVisible()) {
    const { detail, effect, element } = beat;
    if (detail && detail !== "signature") audio.play(detail);
    else if (effect === "hit" || beat.damage)
      audio.play(element ?? "hit", detail === "signature");
    else if (effect === "guard" || effect === "swap") audio.play(effect);
    render(index === 0 ? ".duel-dialogue" : undefined);
  }
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 185
    : beat.effect === "hit"
      ? 650
      : 490;
  timer = setTimeout(() => playSequence(index + 1), duration);
}

root.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>("button");
  if (!button || button.disabled) return;
  const {
    action,
    fighterChoice,
    reserve: reserveChoice,
    difficulty: choice,
    move,
    direction,
  } = button.dataset;
  if (action === "sound") {
    audio.toggle();
    audio.unlock();
    audio.play("select");
    button.setAttribute("aria-pressed", String(audio.enabled));
    return;
  }
  if (direction) return walk(direction, true);
  audio.unlock();
  if (action === "encounter") {
    const encounter = encounterAt(position);
    if (!encounter) return;
    location.hash = "#arena";
    if (!battle || (battle.outcome && !beat)) {
      encountered = encounter.fighter;
      openBattle();
    }
    return;
  }
  if (action === "skip") return finishPlayback(true);
  if (action === "start") encountered = undefined;
  if (action === "start" || action === "rematch") return openBattle();
  if (action === "setup") {
    audio.play("select");
    battle = null;
    render('[data-action="start"]');
  } else if (fighterChoice && !battle) {
    if (fighter !== fighterChoice) audio.play("select");
    if (reserve === fighterChoice) reserve = fighter;
    fighter = fighterChoice as Fighter;
    render('[data-fighter-choice="' + fighter + '"]');
  } else if (reserveChoice && !battle) {
    if (reserve !== reserveChoice) audio.play("select");
    reserve = reserveChoice as Fighter;
    render('[data-reserve="' + reserve + '"]');
  } else if (choice && !battle) {
    if (difficulty !== choice) audio.play("select");
    difficulty = choice as Difficulty;
    render('[data-difficulty="' + difficulty + '"]');
  } else if (move && battle && !beat) {
    const next = playTurn(battle, move as Move);
    if (next === battle) return;
    battle = next;
    if (next.outcome) {
      if (canSave) {
        const stored = savedProgress();
        if (canSave) progress = stored;
      }
      progress = recordResult(progress, next);
      if (canSave)
        try {
          localStorage.setItem(progressKey, JSON.stringify(progress));
        } catch {
          canSave = false;
        }
    }
    playSequence();
  }
});

function walk(direction: string, focus = false) {
  const next = step(position, directions[direction]);
  if (next === position) return;
  audio.unlock();
  audio.play(encounterAt(next) ? "encounter" : "step");
  position = next;
  render(focus ? '[data-direction="' + direction + '"]' : undefined);
}

const movement: Record<string, string> = {
  ArrowUp: "up",
  w: "up",
  ArrowLeft: "left",
  a: "left",
  ArrowDown: "down",
  s: "down",
  ArrowRight: "right",
  d: "right",
};
window.addEventListener("keydown", (event) => {
  const direction = movement[event.key];
  if (
    location.hash !== "#trail" ||
    !direction ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  )
    return;
  event.preventDefault();
  walk(direction);
});
window.addEventListener("hashchange", () => {
  if (!arenaVisible()) audio.stop();
  render("main h1");
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) audio.stop();
});
window.addEventListener("storage", (event) => {
  if (event.key !== progressKey) return;
  progress = savedProgress();
  if (location.hash === "#stats") render();
});
render();
