import type { PublicRoom, Snapshot } from "../shared/types.ts";
import { avatar, giftSprite, workshop } from "./workshop.ts";

export const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const steps = ["Role", "Secret move", "Public vote", "Reveal"];
const phaseStep = {
  lobby: -1,
  role: 0,
  scenario: 1,
  action: 1,
  vote: 2,
  reveal: 3,
  finished: 4,
};
const name = (room: PublicRoom, id: string) =>
  esc(room.players.find((player) => player.id === id)?.name ?? "");
const names = (room: PublicRoom, ids: string[]) =>
  ids.map((id) => name(room, id)).join(", ");
const button = (
  id: string,
  label: string,
  style = "primary",
  disabled = false,
) =>
  `<button type="button" class="button ${style}" id="${id}" ${disabled ? "disabled" : ""}>${label}</button>`;

export function landing(
  demo: boolean,
  form: "create" | "join" | null,
  code: string,
  screen: "welcome" | "prompt" | "menu",
) {
  return `<main class="wrap landing"><div class="intro"><div class="hero-copy">
  <p class="eyebrow">3–8 players · 3 rounds</p><h1>Gift Heist<span>.</span></h1>
  <p class="lede">Someone’s stealing gifts at the North Pole. Grab a secret role, make your move, and see who gets away with it.</p>
  ${screen === "welcome" ? `<div class="buttons hero-buttons">${button("play", "Play")}<a href="/">Agent matches</a></div>` : ""}
  ${screen === "prompt" ? `<section class="paper entry tutorial-prompt" aria-labelledby="tutorial-prompt"><h2 id="tutorial-prompt">Try a tutorial round?</h2><p>Learn your role, make a move, and win a practice round with two computer players. There’s no timer.</p><div class="buttons">${button("tutorial-start", "Try tutorial")}${button("tutorial-skip", "Skip tutorial", "light")}</div></section>` : ""}
  ${screen === "menu" && !form ? `<div class="buttons hero-buttons">${button("open-create", "Create a Heist")}${button("open-join", "Join a Room", "light")}</div>` : ""}
  ${
    form && screen === "menu"
      ? `<form class="paper entry" id="entry"><div class="entry-heading"><h2>${form === "create" ? "Create a Heist" : "Join a Room"}</h2>${button("close-form", "Close", "light")}</div>
  ${form === "join" ? `<label>Room code<input id="room-code" name="code" required minlength="6" maxlength="6" pattern="[A-HJ-NP-Za-hj-np-z2-9]{6}" value="${esc(code)}" autocomplete="off" autocapitalize="characters" placeholder="ABC234"></label>` : ""}
  <label>Display name<input id="display-name" name="name" required maxlength="20" autocomplete="off" placeholder="e.g. Candy Cane"></label>
  <button class="button primary" type="submit" id="entry-submit">${form === "create" ? "Open the room" : "Join the crew"}</button></form>`
      : ""
  }
  ${screen !== "prompt" ? '<button class="text-button" type="button" id="tutorial-start">Practice tutorial</button>' : ""}
  </div>${workshop("lobby")}</div>
  <section class="how" aria-labelledby="how-heading"><h2 id="how-heading">How to play</h2><ol class="steps">
  <li><b>Read your role</b><span>Your envelope tells you how to earn points.</span></li>
  <li><b>Make a secret move</b><span>Steal a gift, protect someone, or cause chaos.</span></li>
  <li><b>Vote out loud</b><span>Pick a suspect and a gift. Then see who scored.</span></li></ol></section>
  <footer>Gift Heist · ${demo ? "Demo timers on" : "A Netlify Unwrapped game"}</footer></main>`;
}

function sprite(room: PublicRoom, id: string) {
  return avatar(room.players.findIndex((player) => player.id === id));
}

function roster(room: PublicRoom, self: string, ranking = false) {
  const players = ranking
    ? [...room.players].sort((a, b) => b.score - a.score)
    : room.players;
  return `<ul class="players">${players.map((player) => `<li>${sprite(room, player.id)}<span class="player-name">${esc(player.name)}${player.id === self ? "<small>You</small>" : ""}${ranking ? "" : `<small>${player.host ? "Host · " : ""}${player.connected ? "Online" : "Offline"}</small>`}</span><strong>${player.score} pts</strong></li>`).join("")}</ul>`;
}

function pick(group: string, value: string, text: string, art = "", hint = "") {
  return `<label class="pick"><input type="radio" name="${group}" value="${esc(value)}" required><span class="pick-card">${art}<span><b>${esc(text)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span></span></label>`;
}

function rolePlan(room: PublicRoom, me: Snapshot["me"]) {
  const gift = esc(
    room.scenario?.gifts.find((item) => item.id === me.objectiveTarget)?.name ??
      "your assigned gift",
  );
  switch (me.role) {
    case "Gift Thief":
      return {
        target: gift,
        move: `Steal ${gift}.`,
        vote: "Vote for the same gift and name someone else as a suspect.",
        points: "You earn 2 points if you get away with this gift.",
        suggested: "steal:" + me.objectiveTarget,
      };
    case "Secret Santa": {
      const player =
        name(room, me.objectiveTarget ?? "") || "your assigned player";
      return {
        target: player,
        move: `Open Protect a player and choose ${player}.`,
        vote: "Name someone else as the suspect. You can vote for any gift.",
        points: "You earn 2 points if your assigned player avoids the blame.",
        suggested: "protect:" + me.objectiveTarget,
      };
    }
    case "Chaos Elf":
      return {
        target: gift,
        move: `Choose Cause chaos to add a vote for ${gift}.`,
        vote: `Vote for ${gift}, or try to split the votes for a tie.`,
        points: "You earn 2 points if either vote ties or this gift wins.",
        suggested: "chaos",
      };
    case "Grinch":
      return {
        target: gift,
        move: `Choose Play innocent to keep the vote clear for ${gift}.`,
        vote: `Vote for ${gift}. It’s the least-loved gift.`,
        points: "You earn 2 points if this gift wins.",
        suggested: "pass",
      };
  }
}

export function gameView({ room, me }: Snapshot) {
  const self = room.players.find((player) => player.id === me.playerId)!;
  const others = room.players.filter((player) => player.id !== self.id);
  const online = room.players.filter((player) => player.connected).length;
  const scenario = room.scenario;
  const progress = `<p class="progress-note">${room.players.filter((player) => player.submitted).length} of ${room.players.length} players submitted</p>`;
  const objective = esc(me.objective ?? "");
  const plan = rolePlan(room, me);
  let main: string;
  switch (room.phase) {
    case "lobby":
      main = `<h1>Crew lobby</h1><p>Share the room code or invite link. You need at least three players.</p>
      <div class="code-tag"><span>Room code</span><strong>${room.code}</strong></div>
      <div class="buttons">${button("copy-invite", "Copy invite link", "light")}${button("copy-code", "Copy code", "light")}</div>
      <p class="lobby-note">${online < 3 ? "Waiting for " + (3 - online) + " more to join." : self.host ? "Your crew is ready." : "Waiting for the host to start."}</p>
      ${self.host ? button("start", "Deal secret roles", "primary", online < 3) : ""}`;
      break;
    case "role":
      main = `<div class="role-board"><div class="role-identity">
      ${sprite(room, self.id)}<div><h1>Your secret role</h1><h2>${me.role}</h2></div>
      <p class="role-target">Your ${me.role === "Secret Santa" ? "player" : "gift"}<strong>${plan?.target ?? ""}</strong></p></div>
      <ol class="role-instructions"><li><b>Your secret move</b><span>${plan?.move ?? objective}</span></li><li><b>Your public vote</b><span>${plan?.vote ?? ""}</span></li></ol>
      <p class="role-points">${plan?.points ?? ""}</p></div>
      <div class="role-footer"><div class="buttons">${button("ready", self.submitted ? "Ready ✓" : "I’m ready", "primary", self.submitted)}<span>${self.submitted ? "Waiting for the crew" : "Read your instructions, then press Ready."}</span></div>
      <div class="ready-status"><p role="status">${room.players.filter((player) => player.submitted).length} of ${room.players.length} players ready. The round starts when everyone is ready.</p>
      <ul class="ready-crew">${room.players.map((player) => `<li><b>${player.id === self.id ? "You" : esc(player.name)}</b><span>${player.submitted ? "Ready" : player.connected ? "Reading" : "Reconnecting"}</span></li>`).join("")}</ul></div></div>`;
      break;
    case "scenario":
      main = `<h1>${esc(scenario!.title)}</h1><p>${esc(scenario!.prompt)}</p><div class="gifts">${scenario!.gifts.map((gift, i) => `<article class="gift">${giftSprite(i)}<div><h3>${esc(gift.name)}</h3><p>${esc(gift.description)}</p></div></article>`).join("")}</div><p class="progress-note">Your secret move is next.</p>`;
      break;
    case "action":
      main = `<h1>Make a secret move</h1><p class="play-tip"><strong>${me.role}:</strong> ${plan?.move ?? objective}</p>
      ${
        self.submitted
          ? '<p class="saved">Move locked in. Your choice stays secret until the reveal.</p>'
          : `<form id="action-form">
      <fieldset><legend>Choose one move</legend>
      <div class="pick-grid gift-controls">${scenario!.gifts.map((gift, i) => pick("move", "steal:" + gift.id, gift.name, giftSprite(i), plan?.suggested === "steal:" + gift.id ? "Your target · Steal" : "Steal")).join("")}</div>
      <div class="pick-grid move-controls">${pick("move", "chaos", "Cause chaos", "", "Boost the wildest gift")}${pick("move", "pass", "Play innocent", "", "Do nothing this round")}
      <details class="protect" ${me.role === "Secret Santa" ? "open" : ""}><summary>Protect a player</summary><div class="pick-grid">${others.map((player) => pick("move", "protect:" + player.id, player.name, sprite(room, player.id), plan?.suggested === "protect:" + player.id ? "Your target · Protect" : "Protect")).join("")}</div></details></div></fieldset>
      <div class="buttons"><button class="button primary" type="submit" id="submit-action" disabled>Lock in my move</button></div></form>`
      }${progress}`;
      break;
    case "vote":
      main = `<h1>Vote with the crew</h1><p class="notice">Your vote is public. ${plan?.vote ?? "Everyone can see it."}</p>
      ${
        self.submitted
          ? '<p class="saved">Vote cast. Waiting for the rest of the crew.</p>'
          : `<form id="vote-form">
      <fieldset id="suspect-step"><legend>1 of 2 · Pick a suspect</legend><div class="pick-grid vote-controls">${others.map((player) => pick("suspect", player.id, player.name, sprite(room, player.id))).join("")}</div>${button("pick-gift", "Next: pick a gift", "primary", true)}</fieldset>
      <fieldset id="gift-step" hidden><legend>2 of 2 · Which gift should win?</legend><div class="pick-grid gift-controls">${scenario!.gifts.map((gift, i) => pick("gift", gift.id, gift.name, giftSprite(i), me.role !== "Secret Santa" && me.objectiveTarget === gift.id ? "Your target" : "")).join("")}</div>
      <div class="buttons">${button("pick-suspect", "Back", "light")}<button class="button primary" type="submit" id="submit-vote" disabled>Cast public vote</button></div></fieldset>
      </form>`
      }${progress}<ul class="ballots">${room.votes.map((vote) => `<li><strong>${name(room, vote.playerId)}</strong> named ${name(room, vote.suspectId)} and voted for ${esc(scenario!.gifts.find((gift) => gift.id === vote.giftId)!.name)}.</li>`).join("")}</ul>`;
      break;
    case "reveal": {
      const result = room.reveal!;
      const giftIndex = scenario!.gifts.findIndex(
        (gift) => gift.id === result.giftId,
      );
      const gift = scenario!.gifts[giftIndex];
      main = `<span class="stamp" id="reveal-stage" aria-live="polite">Counting the votes</span><div id="reveal-result" hidden>
      <div class="reveal-gift">${giftSprite(giftIndex)}<div><p class="eyebrow">Winning gift</p><h1>${esc(gift.name)}</h1></div></div>
      <p class="reveal-outcome">${result.recipientId ? name(room, result.recipientId) + " took the gift." : "Nobody took the gift."}</p>
      <ul class="changes">${result.changes.map((change) => `<li>${sprite(room, change.playerId)}<span><strong>${name(room, change.playerId)}</strong><small>${change.role} · ${esc(change.action)}</small></span><b>+${change.points} pts</b></li>`).join("")}</ul>
      <details class="objective"><summary>What happened?</summary><p>${esc(result.narrator)}</p><ul>${result.evidence.map((line) => `<li>${esc(line)}</li>`).join("")}</ul></details></div>`;
      break;
    }
    case "finished":
      main = `<h1>Holiday Heist Report</h1><div class="winner"><span>${room.report!.winners.length > 1 ? "Joint winners" : "Winner"}</span><strong>${names(room, room.report!.winners)}</strong></div>
      ${roster(room, self.id, true)}<div class="awards">${room.report!.awards.map((award) => `<div><b>${award.title}</b><span>${names(room, award.playerIds)}</span></div>`).join("")}</div>
      <div class="buttons">${self.host ? button("restart", "Play again", "primary", online < 3) : ""}${button("copy-result", "Copy result", "light")}${button("home", "Back to home", "light")}</div>${self.host && online < 3 ? '<p class="progress-note">Reconnect at least three players to play again.</p>' : ""}`;
      break;
  }
  const round =
    room.round && room.phase !== "finished"
      ? `<div class="round-head"><b>Round ${room.round} of 3</b>${room.deadline ? '<span class="timer" aria-label="Time remaining">Time <b id="clock">–</b></span>' : ""}</div><ol class="round-steps" aria-label="Round steps">${steps.map((step, i) => `<li ${i === phaseStep[room.phase] ? 'aria-current="step"' : ""}>${i + 1}. ${step}</li>`).join("")}</ol>`
      : "";
  return `<main class="wrap room-shell live-shell">${round}<div class="room-grid live-grid">
  <aside class="world-panel">${workshop(room.phase, room.players, self.id, esc, room.round ? room.game + room.round - 2 : 0)}${room.phase === "lobby" ? `<section class="lobby-crew"><h2>The crew</h2>${roster(room, self.id)}</section>` : ""}</aside>
  <article class="paper phase-${room.phase}">${main}</article></div></main>`;
}
