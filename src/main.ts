import "./style.css";
import type { Identity, Snapshot } from "../shared/types.ts";
import {
  dropIdentity,
  liveRoom,
  loadIdentity,
  request,
  saveIdentity,
} from "./transport.ts";
import { gameView, landing } from "./views.ts";
import { giftSprite } from "./workshop.ts";
import { mountTutorial } from "./tutorial.ts";
import { sfx } from "./sfx.ts";

const root = document.querySelector<HTMLDivElement>("#app")!;
const query = new URLSearchParams(location.search);
const demo = query.get("demo") === "1";
let code = (query.get("room") ?? "").toUpperCase().slice(0, 6);
let form: "create" | "join" | null = code ? "join" : null;
let identity: Identity | null = code ? loadIdentity(code) : null;
const tutorialKey = "gift-heist:tutorial-offered";
let tutorialOffered = false;
try {
  tutorialOffered = localStorage.getItem(tutorialKey) === "yes";
} catch {
  // The player can still skip or finish during this visit.
}
let landingScreen: "welcome" | "prompt" | "menu" = code
  ? tutorialOffered
    ? "menu"
    : "prompt"
  : "welcome";
let tutorialOpen = false;
let state: Snapshot | null = null;
let offset = 0;
let stopLive: (() => void) | undefined;
let status: "connecting" | "live" | "retrying" = "connecting";
let notice = "";
let busy = false;

root.innerHTML = `<header class="mast"><div class="wrap mast-inner"><button class="brand" type="button" id="brand">${giftSprite(0)} Gift Heist</button><span id="connection"></span></div></header><div class="wrap feedback" id="feedback" role="status"></div><div id="scene"></div>`;
const scene = document.querySelector<HTMLDivElement>("#scene")!;
const feedback = document.querySelector<HTMLDivElement>("#feedback")!;
const connection = document.querySelector<HTMLSpanElement>("#connection")!;

function updateChrome() {
  const label = identity
    ? status === "live"
      ? "Live room"
      : status === "retrying"
        ? "Reconnecting"
        : "Connecting"
    : demo
      ? "Demo mode"
      : "";
  connection.textContent = label;
  connection.className = label
    ? "connection " + (status === "live" ? "online" : "")
    : "";
  if (feedback.dataset.notice !== notice) {
    feedback.textContent = notice;
    feedback.dataset.notice = notice;
  }
  feedback.hidden = !notice;
}
function flash(message: string, tone: "error" | "copy" = "error") {
  if (message) sfx.play(tone);
  notice = message;
  updateChrome();
}

function renderLanding(focusForm = false) {
  updateChrome();
  scene.innerHTML = landing(demo, form, code, landingScreen);
  if (focusForm)
    document
      .querySelector<HTMLInputElement>(
        form === "join" && !code ? "#room-code" : "#display-name",
      )
      ?.focus();
}

function trainingComplete() {
  tutorialOpen = false;
  tutorialOffered = true;
  try {
    localStorage.setItem(tutorialKey, "yes");
  } catch {
    // The landing menu is still available for this visit.
  }
  landingScreen = "menu";
  renderLanding(Boolean(form));
  if (!form) document.getElementById("open-create")?.focus();
  window.scrollTo(0, 0);
}

function soundFor(prior: Snapshot | null, next: Snapshot) {
  if (!prior) return;
  const a = prior.room;
  const b = next.room;
  if (a.game !== b.game || a.phase !== b.phase || a.round !== b.round) {
    if (b.phase === "finished") {
      const won = b.report?.winners.includes(next.me.playerId);
      sfx.play(won ? "win" : b.report?.winners.length ? "lose" : "draw");
    } else if (b.phase === "reveal") sfx.play("reveal");
    else if (a.phase === "lobby") sfx.play("start");
    else sfx.play("phase");
    return;
  }
  if (b.players.length > a.players.length) sfx.play("join");
  else if (
    b.players.filter((p) => p.submitted).length >
    a.players.filter((p) => p.submitted).length
  )
    sfx.play("ready");
}

function updateRoom(next: Snapshot) {
  const prior = state;
  soundFor(prior, next);
  offset = next.serverTime - Date.now();
  state = next;
  const viewChanged =
    !prior ||
    prior.room.phase !== next.room.phase ||
    prior.room.game !== next.room.game ||
    prior.room.round !== next.room.round;
  const submitted = (snapshot: Snapshot) =>
    snapshot.room.players.find((p) => p.id === snapshot.me.playerId)?.submitted;
  const patch = document.createElement("template");
  patch.innerHTML = gameView(next);
  if (viewChanged || !scene.querySelector(".room-shell")) {
    scene.replaceChildren(patch.content);
    if (prior) {
      notice = "";
      updateChrome();
      const heading = scene.querySelector<HTMLElement>(".room-grid h1");
      if (heading && next.room.phase !== "reveal") {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      window.scrollTo(0, 0);
    }
  } else {
    const full =
      next.room.phase === "lobby" ||
      next.room.phase === "finished" ||
      submitted(prior) !== submitted(next);
    const selectors = full
      ? [".room-grid > article", ".world-panel"]
      : [".world-panel", ".ready-status", ".progress-note", ".ballots"];
    const focused = (document.activeElement as HTMLElement | null)?.id;
    for (const selector of selectors) {
      const before = scene.querySelector(selector);
      const after = patch.content.querySelector(selector);
      if (before && after && before.outerHTML !== after.outerHTML)
        before.replaceWith(after);
    }
    if (focused && document.activeElement === document.body)
      document.getElementById(focused)?.focus({ preventScroll: true });
  }
  tick();
}

function tick() {
  if (!state) return;
  const now = Date.now() + offset;
  const clock = document.getElementById("clock");
  if (clock && state.room.deadline !== null) {
    const remaining = Math.max(
      0,
      Math.ceil((state.room.deadline - now) / 1000),
    );
    if (clock.textContent !== remaining + "s") {
      if (remaining > 0 && remaining <= 5 && state.room.phase !== "reveal")
        sfx.play(remaining <= 3 ? "urgent" : "tick");
    }
    clock.textContent = remaining + "s";
  }
  if (state.room.phase !== "reveal") return;
  const stage = document.getElementById("reveal-stage");
  const result = document.getElementById("reveal-result");
  if (!stage || !result) return;
  const elapsed = now - state.room.phaseStartedAt;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const text =
    elapsed >= 1200 || reduced
      ? "Case closed"
      : elapsed >= 520
        ? "Opening the delivery crate"
        : "Counting the votes";
  if (stage.textContent !== text) stage.textContent = text;
  result.hidden = !reduced && elapsed < 1200;
}
setInterval(tick, 100);

function roomUrl(roomCode: string, fast: boolean) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set("room", roomCode);
  if (fast) url.searchParams.set("demo", "1");
  return url;
}
function enter(pass: Identity) {
  identity = pass;
  code = pass.roomCode;
  scene.innerHTML =
    '<main class="wrap"><p class="paper connecting">Opening your case file…</p></main>';
  stopLive = liveRoom(
    pass,
    updateRoom,
    (next) => {
      status = next;
      updateChrome();
      if (next === "retrying" && !state)
        scene.innerHTML =
          '<main class="wrap"><p class="paper connecting">The connection dropped. Trying the case file again…</p></main>';
    },
    (message) => {
      dropIdentity(pass.roomCode);
      identity = null;
      state = null;
      form = "join";
      landingScreen = "menu";
      flash(message);
      renderLanding();
    },
  );
}
function home() {
  stopLive?.();
  identity = null;
  state = null;
  code = "";
  form = null;
  landingScreen = "welcome";
  notice = "";
  history.replaceState(
    null,
    "",
    location.pathname + (demo ? "?demo=1" : "?classic=1"),
  );
  renderLanding();
  window.scrollTo(0, 0);
}

async function command(route: string, fields: Record<string, unknown> = {}) {
  if (!identity || !state || busy) return;
  busy = true;
  try {
    flash("");
    await request<Snapshot>(
      "/" + identity.roomCode + "/" + route,
      { game: state.room.game, round: state.room.round, ...fields },
      identity,
    );
  } catch (error) {
    flash(
      error instanceof Error
        ? error.message
        : "The server couldn't record that move.",
    );
  } finally {
    busy = false;
  }
}
async function copy(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    flash(label + " copied.", "copy");
  } catch {
    const field = document.createElement("textarea");
    field.readOnly = true;
    field.setAttribute("aria-label", label);
    field.value = text;
    flash("Select and copy " + label.toLowerCase() + ".", "copy");
    feedback.querySelector("textarea")?.remove();
    feedback.append(field);
    field.select();
  }
}

root.addEventListener("click", (event) => {
  const pressed = (event.target as HTMLElement).closest("button");
  const id = pressed?.id;
  if (id === "brand" && tutorialOpen) return trainingComplete();
  if (id === "brand" || id === "home") return home();
  if (id === "play") {
    landingScreen = tutorialOffered ? "menu" : "prompt";
    renderLanding();
    document
      .getElementById(tutorialOffered ? "open-create" : "tutorial-start")
      ?.focus();
    return;
  }
  if (id === "tutorial-skip") return trainingComplete();
  if (id === "tutorial-start") {
    tutorialOpen = true;
    flash("");
    mountTutorial(scene, trainingComplete);
    return;
  }
  if (id === "open-create" || id === "open-join" || id === "close-form") {
    form = id === "open-create" ? "create" : id === "open-join" ? "join" : null;
    flash("");
    renderLanding(Boolean(form));
    return;
  }
  if (!state) return;
  if (pressed?.dataset.suspect) {
    const options = scene.querySelectorAll<HTMLInputElement>(
      '#suspect-step input[name="suspect"]',
    );
    const chosen = [...options].find(
      (input) => input.value === pressed.dataset.suspect,
    );
    chosen?.click();
    if (chosen && !chosen.closest("fieldset")?.hidden)
      scene.querySelector<HTMLButtonElement>("#pick-gift")?.focus();
    return;
  }
  if (id === "pick-gift" || id === "pick-suspect") {
    const next = id === "pick-gift";
    scene.querySelector<HTMLElement>("#suspect-step")!.hidden = next;
    scene.querySelector<HTMLElement>("#gift-step")!.hidden = !next;
    const legend = scene.querySelector<HTMLElement>(
      next ? "#gift-step legend" : "#suspect-step legend",
    )!;
    legend.tabIndex = -1;
    legend.focus();
    return;
  }
  const { room } = state;
  if (id === "copy-invite")
    void copy(roomUrl(room.code, room.demo).href, "Invite link");
  if (id === "copy-code") void copy(room.code, "Room code");
  if (id === "start" || id === "restart" || id === "ready") void command(id);
  if (id === "copy-result") {
    const names = (ids: string[]) =>
      ids.map((id) => room.players.find((p) => p.id === id)!.name).join(", ");
    const scores = [...room.players]
      .sort((a, b) => b.score - a.score)
      .map((p) => p.name + " " + p.score + " pts");
    void copy(
      [
        "Holiday Heist Report",
        "Winner: " + names(room.report!.winners),
        ...scores,
        ...room.report!.awards.map(
          (award) => award.title + ": " + names(award.playerIds),
        ),
      ].join("\n"),
      "Result",
    );
  }
});

root.addEventListener("change", (event) => {
  const input = event.target as HTMLInputElement;
  const buttonId =
    input.name === "move"
      ? "submit-action"
      : input.name === "suspect"
        ? "pick-gift"
        : input.name === "gift"
          ? "submit-vote"
          : null;
  if (buttonId)
    scene.querySelector<HTMLButtonElement>("#" + buttonId)!.disabled = false;
});

root.addEventListener("submit", (event) => {
  event.preventDefault();
  const target = event.target as HTMLFormElement;
  const data = new FormData(target);
  if (target.id === "action-form") sfx.play("submit");
  if (target.id === "vote-form") sfx.play("vote");
  if (target.id === "action-form") {
    const [kind, pick] = String(data.get("move")).split(":");
    void command("action", { kind, ...(pick ? { target: pick } : {}) });
  }
  if (target.id === "vote-form" && data.has("suspect") && data.has("gift"))
    void command("vote", {
      suspectId: data.get("suspect"),
      giftId: data.get("gift"),
    });
  if (target.id === "entry") void join(data);
});

async function join(data: FormData) {
  if (busy) return;
  busy = true;
  const submit = document.querySelector<HTMLButtonElement>("#entry-submit")!;
  submit.disabled = true;
  try {
    const name = String(data.get("name"));
    const joining = form === "join";
    const entered = String(data.get("code") ?? "")
      .trim()
      .toUpperCase();
    const pass = await request<Identity>(
      joining ? "/" + entered + "/join" : "",
      joining ? { name } : { name, demo },
    );
    saveIdentity(pass);
    history.replaceState(null, "", roomUrl(pass.roomCode, demo));
    flash("");
    enter(pass);
  } catch (error) {
    flash(
      error instanceof Error ? error.message : "The room couldn't be opened.",
    );
    submit.disabled = false;
  } finally {
    busy = false;
  }
}

if (identity) enter(identity);
else renderLanding();
