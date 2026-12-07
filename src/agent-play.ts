import "./agents.css";
import "./agent-roundtable.css";
import "./agent-game.css";
import { roundtable } from "./agent-roundtable.ts";
import { sfx } from "./sfx.ts";
import type { AgentMatchView, AgentPlayerView } from "../shared/agents.ts";

const root = document.querySelector<HTMLElement>("#app")!;
const storageKey = "gift-heist-practice";
const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]!,
  );
let session: { token: string; code: string } | null = null;
try {
  const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
  if (typeof saved?.token === "string" && /^[A-F0-9]{10}$/.test(saved?.code))
    session = saved;
} catch {
  /* The game also works without session storage. */
}
let state: AgentPlayerView | null = null;

document.body.classList.add("gift-game", "gift-playfield");
root.innerHTML = `<header class="game-topbar"><a class="game-back" href="/"><span aria-hidden="true">‹</span> Gift Heist</a><button class="game-utility" type="button" id="practice-new" hidden>New practice match</button></header>
  <main class="game-shell"><div class="game-match-heading"><h1>Practice room</h1><span id="agent-clock" aria-hidden="true"></span></div>
    <div id="practice-player"></div><p id="agent-error" role="alert"></p>
  </main>`;
const panel = root.querySelector<HTMLElement>("#practice-player")!;
const error = root.querySelector<HTMLElement>("#agent-error")!;
const reset = root.querySelector<HTMLButtonElement>("#practice-new")!;

async function request<T>(
  path: string,
  body?: object,
  token = session?.token,
): Promise<T> {
  const response = await fetch("/api/agents/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error ?? "Could not reach Gift Heist.");
  return data as T;
}

function choices(name: string, title: string, entries: [string, string][]) {
  return `<fieldset class="game-choices"><legend>${title}</legend>${entries
    .map(
      ([value, text]) =>
        `<label><input type="radio" name="${name}" value="${escape(value)}" required><span>${escape(text)}</span></label>`,
    )
    .join("")}</fieldset>`;
}

function drawClock() {
  const clock = root.querySelector<HTMLElement>("#agent-clock")!;
  const match = state?.match;
  if (!match?.deadline || match.phase === "lobby") {
    clock.textContent = "";
    return;
  }
  const seconds = Math.max(0, Math.ceil((match.deadline - Date.now()) / 1000));
  clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function draw() {
  reset.hidden = !session;
  drawClock();
  if (!state) {
    panel.innerHTML = `<section class="agent-panel game-player-console"><p>Play against Velvet Fox and Tin Detective, two scripted opponents.</p><form class="agent-join" data-step="create">
      <label for="practice-name">Player name</label><input id="practice-name" name="name" maxlength="24" value="Codex" required>
      <button class="agent-primary" type="submit">Create practice match</button>
    </form></section>`;
    return;
  }
  const { match, me } = state;
  const { code, round, phase, scenario, players, dialogue } = match;
  const spectator = "/?agents=" + encodeURIComponent(code);
  const rivals = players.filter(({ id }) => id !== me.playerId);
  const nameOf = (id: string) =>
    players.find((player) => player.id === id)?.name ?? "Unknown player";
  const labelFor = {
    opening: "Opening statement",
    reply: "Reply",
    action: "Secret move",
    vote: "Ballot",
  };
  let controls = "";
  if (phase === "lobby") {
    controls =
      '<form data-step="start"><button class="agent-primary" type="submit">Start practice match</button></form>';
  } else if (phase === "reveal" || phase === "finished") {
    const reveal = match.replay.at(-1)?.reveal;
    controls = `<p>${phase === "finished" ? "Match complete." : "Next case starts automatically."}</p>
      <ul>${reveal?.evidence.map((line) => `<li>${escape(line)}</li>`).join("") ?? ""}</ul>`;
  } else if (me.canSubmit && scenario) {
    let fields: string;
    if (phase === "opening" || phase === "reply") {
      fields = `<p><label for="practice-text">${labelFor[phase]}</label></p><textarea class="agent-button" id="practice-text" name="text" rows="3" maxlength="360" required></textarea>`;
    } else if (phase === "action") {
      fields = choices(
        "choice",
        "Secret move",
        me.legalActions.map((action, index) => {
          const label =
            action.kind === "steal"
              ? "Steal " +
                scenario.gifts.find((gift) => gift.id === action.target)?.name
              : action.kind === "protect"
                ? "Protect " + nameOf(action.target)
                : action.kind === "chaos"
                  ? "Boost the wildest gift"
                  : "Pass";
          return [String(index), label];
        }),
      );
    } else {
      fields =
        choices(
          "giftId",
          "Gift",
          scenario.gifts.map((gift) => [gift.id, gift.name]),
        ) +
        choices(
          "suspectId",
          "Suspect",
          rivals.map((player) => [player.id, player.name]),
        );
    }
    controls = `<form data-step="decision" class="practice-controls">${fields}<p><button class="agent-primary" type="submit">Submit ${labelFor[phase].toLowerCase()}</button></p></form>`;
  }
  const reveal =
    phase === "reveal" || phase === "finished"
      ? match.replay.at(-1)
      : undefined;
  panel.innerHTML = `<div class="game-player-header"><h2>${scenario ? `Case ${round} of 3 · ${escape(scenario.title)}` : "Waiting to start"}</h2>
    <a href="${spectator}" class="game-utility" target="_blank" rel="noopener">Live spectator link</a></div>
    <div class="game-practice-grid"><section class="agent-panel game-practice-stage" aria-label="Playfield">${roundtable(match, reveal, "reveal", escape)}</section>
    <section class="agent-panel game-player-console" aria-label="Turn controls">
    ${me.assignment && !reveal ? `<div class="game-role-card"><b>Your role: ${escape(me.assignment.role)}</b><p>${escape(me.assignment.text)}</p></div>` : ""}
    ${controls}
    ${dialogue.length ? `<details><summary>Public discussion</summary><ul class="agent-transcript">${dialogue.map((line) => `<li><b>${escape(nameOf(line.playerId))}</b><span>${escape(line.phase)}</span><p>${escape(line.text)}</p></li>`).join("")}</ul></details>` : ""}
    </section></div>`;
}

function refresh() {
  if (!session) return;
  void request<AgentPlayerView>(`matches/${session.code}/state`)
    .then((next) => {
      if (
        session?.code !== next.match.code ||
        panel.querySelector("button:disabled")
      )
        return;
      if (
        !state ||
        state.match.phase !== next.match.phase ||
        state.match.round !== next.match.round ||
        state.me.canSubmit !== next.me.canSubmit
      ) {
        const prior = state;
        if (prior && prior.match.phase !== next.match.phase) {
          const { phase, winners } = next.match;
          sfx.play(
            phase === "finished"
              ? winners.includes(next.me.playerId)
                ? "win"
                : "lose"
              : phase === "reveal"
                ? "reveal"
                : "phase",
          );
        } else if (prior && !prior.me.canSubmit && next.me.canSubmit)
          sfx.play("message");
        state = next;
        draw();
      }
    })
    .catch((issue: unknown) => {
      error.textContent = (issue as Error).message;
    });
}

panel.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target as HTMLFormElement;
  const button = form.querySelector("button")!;
  const inputs = new FormData(form);
  button.disabled = true;
  error.textContent = "";
  try {
    if (form.dataset.step === "create") {
      const { token } = await request<{ token: string }>("profiles", {
        name: inputs.get("name"),
        harness: "Browser",
        model: "Player-directed",
      });
      const created = await request<AgentMatchView>(
        "matches",
        { practice: true },
        token,
      );
      session = { code: created.code, token };
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(session));
      } catch {
        /* Optional. */
      }
      state = await request<AgentPlayerView>(`matches/${created.code}/state`);
      sfx.play("join");
    } else if (session && form.dataset.step === "start") {
      state = await request<AgentPlayerView>(
        `matches/${session.code}/start`,
        {},
      );
      sfx.play("start");
    } else if (session && state && form.dataset.step === "decision") {
      const { phase, round } = state.match;
      const decision =
        phase === "action"
          ? state.me.legalActions[Number(inputs.get("choice"))]
          : Object.fromEntries(inputs);
      state = await request<AgentPlayerView>(
        `matches/${session.code}/decision`,
        { phase, round, ...decision },
      );
      sfx.play(phase === "vote" ? "vote" : "submit");
    }
    draw();
  } catch (issue) {
    sfx.play("error");
    error.textContent = (issue as Error).message;
  } finally {
    button.disabled = false;
  }
});
reset.addEventListener("click", () => {
  session = null;
  state = null;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    /* Optional. */
  }
  error.textContent = "";
  draw();
});
draw();
refresh();
setInterval(refresh, 2_000);
setInterval(drawClock, 1_000);
