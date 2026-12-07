import {
  burstCost,
  canExtract,
  canUse,
  conditions,
  matchup,
  turnLimit,
  type Beat,
  type FighterState,
  type Gift,
  difficulties,
  fighters,
  maxEnergy,
  moveName,
  type Battle,
  type Difficulty,
  type Fighter,
  type Move,
  type Outcome,
} from "./combat.ts";
import { levelAt, type Progress } from "./progress.ts";

const fighterKeys = Object.keys(fighters) as Fighter[];
const difficultyKeys = Object.keys(difficulties) as Difficulty[];
const outcomeNames: Record<Outcome, string> = {
  win: "Victory",
  loss: "Defeat",
  draw: "Draw",
};
const sprite = (fighter: Fighter) =>
  `<canvas data-fighter="${fighter}" width="80" height="70" aria-hidden="true"></canvas>`;

function meter(label: string, value: number, max: number) {
  return `<div class="duel-meter" role="meter" aria-label="${label}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${max}"><span style="--fill:${(value / max) * 100}%"></span></div>`;
}

export function duelHeader(
  progress: Progress,
  stats: boolean,
  trail: boolean,
  sound: boolean,
) {
  const rank = levelAt(progress.xp);
  return `<header class="duel-header"><a class="duel-brand" href="#arena"><i aria-hidden="true"></i> Gift Heist</a><nav aria-label="Duel navigation">
  <a href="#arena" ${!stats && !trail ? 'aria-current="page"' : ""}>Arena</a><a href="#trail" ${trail ? 'aria-current="page"' : ""}>Trail</a><a href="#stats" ${stats ? 'aria-current="page"' : ""}>Stats</a></nav>
  <div class="duel-header-tools"><a href="#stats" class="duel-rank" aria-label="Level ${rank.level}, ${progress.xp} total XP"><b>Lv. ${rank.level}</b>${meter("XP to next level", rank.current, rank.next)}</a>
  <button class="duel-sound" type="button" data-action="sound" aria-pressed="${sound}">Sound</button></div></header>`;
}

function fighterHUD(label: string, state: FighterState) {
  const kit = fighters[state.fighter];
  return `<div class="fighter-hud"><div class="fighter-label"><p>${label}</p><span class="element-tag ${kit.element.toLowerCase()}">${kit.element}</span></div><strong>${kit.name}</strong>
    <div class="fighter-hp"><span>HP</span><b>${state.hp} / ${kit.hp}</b></div>
    ${meter(label + " health", state.hp, kit.hp)}<div class="fighter-energy">Energy ${state.energy}/${maxEnergy}${state.status ? `<span class="condition" title="${conditions[state.status.kind]}">${state.status.kind} · ${state.status.turns}</span>` : ""}</div></div>`;
}

const sparks = [0, 56, 111, 165, 222, 283]
  .map((angle) => `<i style="--angle:${angle}deg"></i>`)
  .join("");

function arena(lead: Fighter, battle: Battle | null, beat: Beat | null) {
  const field = beat?.field ?? battle?.field;
  const gift = beat?.gift ?? battle?.gift;
  const own = field?.player.active.fighter ?? lead;
  const bot = field?.bot.active.fighter ?? (lead === "yeti" ? "fox" : "yeti");
  const left = field?.player.active;
  const right = field?.bot.active;
  const detail = beat?.detail;
  const giftEvent =
    detail === "seal" ||
    detail === "claim" ||
    detail === "drop" ||
    detail === "extract";
  const giftSide = gift?.carrier ?? "arena";
  function creature(
    side: "player" | "bot",
    fighter: Fighter,
    state: FighterState | undefined,
  ) {
    const hit =
      beat?.damage !== undefined &&
      (beat.effect === "hit" ? beat.actor !== side : beat.actor === side);
    const scope = beat?.actor === side ? beat.effect : "";
    return `<div class="arena-combatant arena-${side} ${state?.hp === 0 ? "defeated" : ""} ${hit ? "taking-hit" : ""} beat-${scope}">
      ${sprite(fighter)}
      ${hit ? `<div class="duel-impact ${beat.element?.toLowerCase() ?? "neutral"}"><span>-${beat.damage}</span></div><div class="duel-sparks ${beat.element?.toLowerCase() ?? "neutral"} ${detail === "signature" ? "signature-sparks" : ""}" aria-hidden="true">${sparks}</div>` : ""}
      ${scope === "guard" ? '<div class="duel-shield" aria-hidden="true"></div>' : ""}</div>`;
  }
  return `<div class="duel-stage expedition"><canvas class="duel-landscape" width="640" height="300" aria-hidden="true"></canvas>
    <span class="arena-location">North Pole · Frostlight Arena</span>
    <span class="arena-round">${battle ? "Turn " + (beat || battle.outcome ? battle.turn : battle.turn + 1) : "Solo expedition"}</span>
    ${creature("player", own, left)}${creature("bot", bot, right)}
    ${gift?.extracted ? "" : `<div class="arena-parcel ${gift?.carrier ? "parcel-" + gift.carrier : ""} ${gift && !gift.seals ? "parcel-open" : ""}" aria-hidden="true"><i></i></div>`}
    ${giftEvent ? `<div class="duel-sparks gift-sparks gift-${giftSide} gift-effect-${detail}" aria-hidden="true">${sparks}</div>` : ""}
    <div class="arena-hud">${left && right ? fighterHUD("You", left) + fighterHUD("Rival", right) : `<div class="fighter-hud"><p>Lead creature</p><strong>${fighters[own].name}</strong></div><div class="fighter-hud"><p>Wild rival</p><strong>${fighters[bot].name}</strong></div>`}</div></div>`;
}

function moveButton(move: Exclude<Move, "extract">, battle: Battle) {
  const { player, bot } = battle.field;
  const fighter = player.active.fighter;
  const kit = fighters[fighter];
  const advantage = matchup(fighter, bot.active.fighter);
  const effectiveness =
    advantage > 1
      ? "Strong matchup"
      : advantage < 1
        ? "Resisted"
        : "Even matchup";
  const label = {
    attack: kit.element,
    quick: "Neutral · First strike",
    guard: "Defense",
    burst: kit.element + " · Signature",
    switch: "Squad",
  }[move];
  const note = {
    attack: effectiveness + " · +1 energy",
    quick: "10 damage · +1 energy",
    guard: "Block 60% · +2 energy",
    burst: canUse(player, move)
      ? effectiveness + " · " + kit.status
      : `Requires ${burstCost} energy`,
    switch: "",
  }[move];
  return `<button class="duel-move move-${move}" data-move="${move}" type="button" ${canUse(player, move) ? "" : "disabled"}><span>${label}</span><strong>${moveName(fighter, move)}</strong><small>${note}</small></button>`;
}

function heistStatus(gift: Gift) {
  const title = gift.extracted
    ? gift.extracted === "player"
      ? "Gift extracted"
      : "Rival extracted the gift"
    : gift.carrier === "player"
      ? "You hold the gift"
      : gift.carrier === "bot"
        ? "The rival holds the gift"
        : gift.seals
          ? gift.seals + (gift.seals === 1 ? " seal left" : " seals left")
          : "Gift on the ground";
  const tip = gift.extracted
    ? ""
    : gift.carrier === "player"
      ? "Extract with a living reserve. Your rival gets one move to stop you."
      : gift.carrier === "bot"
        ? "Use a strong matchup hit to steal it back or root the carrier to stop an escape."
        : gift.seals
          ? "Break seals with strong matchup hits or signature moves."
          : "Land any damaging hit to take it.";
  return `<div class="heist-status" data-owner="${gift.carrier ?? "arena"}"><span class="heist-icon" aria-hidden="true"></span><div><b>${title}</b>${tip ? `<p>${tip}</p>` : ""}</div>${gift.seals ? `<span class="heist-seals" aria-hidden="true"><i></i><i ${gift.seals === 1 ? 'class="broken"' : ""}></i></span>` : ""}</div>`;
}

function battleControls(battle: Battle, progress: Progress, beat: Beat | null) {
  if (beat)
    return `<div class="duel-controls resolving"><p class="duel-dialogue" role="status">${beat.text}</p><button type="button" class="duel-skip" data-action="skip">Skip animation</button></div>`;
  if (battle.outcome) {
    const result = progress.recent.find((item) => item.id === battle.id);
    const ending = battle.gift.extracted
      ? battle.beats.find((event) => event.gift.extracted)?.text
      : battle.turn >= turnLimit
        ? "Decided by each squad’s remaining HP."
        : battle.beats.at(-1)?.text;
    return `<div class="duel-result duel-${battle.outcome}"><div><h2 id="duel-result-heading">${outcomeNames[battle.outcome]} <span>+${result?.xp ?? 0} XP</span></h2><p>${ending ?? ""}</p></div>
      <div class="result-actions"><button type="button" data-action="rematch" class="duel-primary">Rematch</button><button type="button" data-action="setup">Change squad</button></div></div>`;
  }
  const reserve = battle.field.player.reserve;
  const extraction = battle.gift.carrier === "player";
  const extractLabel = !reserve.hp
    ? "Needs a living reserve"
    : battle.field.player.active.status?.kind === "Rooted"
      ? "Rooted · cannot escape"
      : "Resolves after the rival’s move";
  return `<div class="duel-controls"><p class="duel-dialogue" role="status">What will ${fighters[battle.field.player.active.fighter].name} do?</p>
    <div class="duel-moves" aria-label="Battle moves">${(["attack", "quick", "guard", "burst"] as const).map((move) => moveButton(move, battle)).join("")}</div>
    <div class="duel-command-strip">${extraction ? `<button class="duel-primary duel-extract" type="button" data-move="extract" ${canExtract(battle.field, battle.gift, "player") ? "" : "disabled"}>Extract gift<small>${extractLabel}</small></button>` : ""}<button class="duel-switch" type="button" data-move="switch" ${canUse(battle.field.player, "switch") ? "" : "disabled"}>Switch to ${fighters[reserve.fighter].name} <small>${!reserve.hp ? "Fainted" : battle.field.player.active.status?.kind === "Rooted" ? "Rooted" : extraction ? "Drops the gift" : "Uses this turn"}</small></button>
    ${battle.beats.length ? `<details><summary>Last turn</summary><ol>${battle.beats.map((item) => `<li>${item.text}</li>`).join("")}</ol></details>` : ""}</div></div>`;
}

function squadRow(creature: FighterState, active: boolean) {
  const data = fighters[creature.fighter];
  return `<div class="squad-member">${sprite(creature.fighter)}<div><strong>${data.name}</strong><span>${data.element} · ${creature.hp ? creature.hp + " HP" : "Fainted"}${active ? " · Active" : ""}</span></div></div>`;
}

export function arenaView(
  fighter: Fighter,
  reserve: Fighter,
  difficulty: Difficulty,
  battle: Battle | null,
  progress: Progress,
  beat: Beat | null,
) {
  const field = beat?.field ?? battle?.field;
  const picked = (key: Fighter) =>
    key === fighter ? "Lead" : key === reserve ? "Reserve" : "";
  return `<main class="duel-wrap"><div class="duel-title"><div><p>Solo bot battles</p><h1>Frostlight Arena</h1></div>${battle ? `<span class="duel-mode">${difficulties[battle.difficulty].name} bot</span>` : '<a class="duel-mode" href="/">Agent matches</a>'}</div>
    <div class="duel-layout"><section class="duel-display" aria-label="Battle screen">${arena(fighter, battle, beat)}
      ${battle ? heistStatus(beat?.gift ?? battle.gift) : ""}
      ${battle ? battleControls(battle, progress, beat) : `<div class="duel-start"><p><strong>${fighters[fighter].name} + ${fighters[reserve].name}</strong><small>${difficulties[difficulty].name} · ${difficulties[difficulty].winXP} XP for a win</small></p><button class="duel-primary" data-action="start" type="button">Start duel</button></div>`}</section>
      <aside class="duel-settings">
      ${
        field
          ? `<h2>Your squad</h2>${squadRow(field.player.active, true)}${squadRow(field.player.reserve, false)}<h2>Rival squad</h2>${squadRow(field.bot.active, true)}${squadRow(field.bot.reserve, false)}`
          : `<h2>Choose your lead</h2><div class="duel-roster" aria-label="Lead creature">${fighterKeys.map((key) => `<button type="button" data-fighter-choice="${key}" aria-pressed="${fighter === key}">${sprite(key)}<span><strong>${fighters[key].name}</strong><small>${fighters[key].element} · ${fighters[key].hp} HP ${picked(key) ? "· " + picked(key) : ""}</small></span></button>`).join("")}</div>
      <h2>Choose a reserve</h2><div class="duel-reserves">${fighterKeys
        .filter((key) => key !== fighter)
        .map(
          (key) =>
            `<button type="button" data-reserve="${key}" aria-pressed="${reserve === key}">${fighters[key].name}</button>`,
        )
        .join("")}</div>
      <h2>Bot difficulty</h2><div class="duel-difficulties" aria-label="Bot difficulty">${difficultyKeys.map((key) => `<button type="button" data-difficulty="${key}" aria-pressed="${difficulty === key}">${difficulties[key].name}</button>`).join("")}</div>
      <p class="difficulty-description">${difficulties[difficulty].description}</p>`
      }
      <details class="duel-guide" ${!battle ? "open" : ""}><summary>Battle guide</summary><p>Flame beats Grove. Grove beats Frost. Frost beats Flame.</p><p>Win by knocking out both rivals or extracting the gift. Strong matchup hits and signature moves break seals. The attacker who breaks the last seal takes the gift. A strong hit can steal it back unless the carrier braces.</p></details>
      </aside></div></main>`;
}

export function statsView(progress: Progress, canSave: boolean) {
  const rank = levelAt(progress.xp);
  const wins = difficultyKeys.reduce(
    (total, key) => total + progress.counts[key].win,
    0,
  );
  const losses = difficultyKeys.reduce(
    (total, key) => total + progress.counts[key].loss,
    0,
  );
  const draws = difficultyKeys.reduce(
    (total, key) => total + progress.counts[key].draw,
    0,
  );
  const total = wins + losses + draws;
  return `<main class="duel-wrap"><div class="duel-title"><div><p>Solo bot battles</p><h1>Battle stats</h1></div><a class="duel-primary" href="#arena">Back to arena</a></div>
  <div class="duel-stats"><section class="stats-level"><div><h2>Level ${rank.level}</h2><span>${progress.xp} total XP</span></div>${meter("XP to next level", rank.current, rank.next)}<p>${rank.current} / ${rank.next} XP to level ${rank.level + 1}</p></section>
  <dl class="stats-totals">${[
    ["Duels", total],
    ["Wins", wins],
    ["Losses", losses],
    ["Draws", draws],
    ["Win rate", total ? Math.round((100 * wins) / total) + "%" : "—"],
    ["Best streak", progress.bestStreak],
  ]
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join("")}</dl>
  <div class="stats-detail"><section><h2>By difficulty</h2><table><thead><tr><th scope="col">Bot</th><th scope="col">Wins</th><th scope="col">Losses</th><th scope="col">Draws</th></tr></thead><tbody>
  ${difficultyKeys.map((key) => `<tr><th scope="row">${difficulties[key].name}</th><td>${progress.counts[key].win}</td><td>${progress.counts[key].loss}</td><td>${progress.counts[key].draw}</td></tr>`).join("")}</tbody></table></section>
  <section><h2>Recent duels</h2>${progress.recent.length ? `<ol class="recent-duels">${progress.recent.map((result) => `<li><span><strong>${outcomeNames[result.outcome]}</strong><small>${fighters[result.fighter].name} · ${difficulties[result.difficulty].name} · ${result.turns} turns</small></span><b>+${result.xp} XP</b></li>`).join("")}</ol>` : "<p>Your completed duels will appear here.</p>"}</section></div>
  <p class="stats-storage">${canSave ? "Progress is saved in this browser." : "Browser storage is off. Progress lasts until you close or refresh this page."}</p></div></main>`;
}
