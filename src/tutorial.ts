import { resolveRound, type RoundPlayer } from "../shared/round.ts";
import type { Scenario } from "../shared/types.ts";
import { avatar, giftSprite, workshop, type Scene } from "./workshop.ts";

const gifts = [
  { id: "train", name: "Toy Train", icon: "", description: "" },
  { id: "mug", name: "Mismatched Mug", icon: "", description: "" },
  { id: "globe", name: "Disco Snow Globe", icon: "", description: "" },
];
const scenario: Scenario = {
  id: "practice",
  title: "A practice heist",
  prompt: "",
  gifts,
  voteQuestion: "Who looks suspicious?",
  narrator: "",
  leastLoved: "mug",
  wildest: "globe",
};
const crew = ["You", "Pip", "Moss"].map((name, index) => ({
  id: ["you", "pip", "moss"][index],
  name,
  connected: true,
  host: false,
  score: 0,
  submitted: false,
}));
const lesson = ["Role", "Secret move", "Suspect", "Vote for a gift", "Result"];
const phases: Scene[] = ["role", "action", "vote", "vote", "reveal"];
const answer: Record<number, string> = { 1: "train", 2: "pip", 3: "train" };
const guidance: Record<number, string> = {
  1: "Choose the Toy Train. It’s the gift written in your secret goal.",
  2: "Choose Pip. In this practice round, Pip was spotted by the gift shelf.",
  3: "Vote for the Toy Train. The gift you tried to steal has to win the gift vote.",
};
const button = (
  id: string,
  label: string,
  style = "primary",
  disabled = false,
) =>
  `<button type="button" class="button ${style}" id="${id}" ${disabled ? "disabled" : ""}>${label}</button>`;

function practiceResult(steal: string, suspect: string, gift: string) {
  const players: RoundPlayer[] = [
    {
      id: "you",
      name: "You",
      assignment: { role: "Gift Thief", target: "train", text: "" },
      action: { kind: "steal", target: steal },
      vote: { playerId: "you", suspectId: suspect, giftId: gift },
    },
    {
      id: "pip",
      name: "Pip",
      assignment: { role: "Grinch", target: "mug", text: "" },
      action: { kind: "pass" },
      vote: { playerId: "pip", suspectId: "moss", giftId: "mug" },
    },
    {
      id: "moss",
      name: "Moss",
      assignment: { role: "Chaos Elf", target: "globe", text: "" },
      action: { kind: "pass" },
      vote: { playerId: "moss", suspectId: "pip", giftId: "train" },
    },
  ];
  return resolveRound(players, scenario);
}

export function mountTutorial(container: HTMLElement, onExit: () => void) {
  let step = 0;
  let selected = "";
  let hint = "";
  const choices: string[] = [];

  function render(focus = true) {
    function choice(value: string, label: string, sprite: string) {
      return `<button class="pick-card tutorial-choice" type="button" data-choice="${value}" aria-pressed="${selected === value}">${sprite}<b>${label}</b></button>`;
    }
    let card: string;
    if (step === 0) {
      card = `<h1>Your secret role</h1><div class="briefing">${avatar(0)}<div><h2>Gift Thief</h2><p>Your goal is to get the Toy Train delivered to you. You’ll earn 2 points if you pull it off.</p></div></div>
      <p>Every player gets a private goal. In a live game, the crew sees your moves when the round ends.</p>
      <details class="objective"><summary>What are the other roles?</summary><ul>
      <li><b>Secret Santa</b> keeps an assigned player from catching the blame.</li>
      <li><b>Chaos Elf</b> wants a tie or the wildest gift to win.</li>
      <li><b>Grinch</b> wants the least-loved gift to win.</li></ul></details>
      ${button("lesson-next", "Ready")}`;
    } else if (step === 4) {
      const result = practiceResult(choices[1], choices[2], choices[3]);
      const points = result.changes.find(
        (change) => change.playerId === "you",
      )!.points;
      card = `<h1>You won the practice round!</h1><div class="briefing">${giftSprite(0)}<p>You got the <b>Toy Train</b> and earned <b>${points} points</b>.</p></div>
        <p>The Toy Train won the gift vote. Pip caught the blame, and you were the only player who tried to steal the winning gift.</p>
        <p class="progress-note">A multiplayer game has three rounds. Your role and goal can change each round.</p>
        ${button("lesson-exit", "Play with friends")}`;
    } else {
      const title = [
        "",
        "Make a secret move",
        "Pick a suspect",
        "Vote for a gift",
      ][step];
      const choicesMarkup =
        step === 2
          ? crew
              .slice(1)
              .map((player, index) =>
                choice(player.id, player.name, avatar(index + 1)),
              )
              .join("")
          : gifts
              .map((gift, index) =>
                choice(gift.id, gift.name, giftSprite(index)),
              )
              .join("");
      const context = [
        "",
        "Steal the gift that matches your goal. The crew can see that you acted, but your choice stays private until the reveal.",
        "The suspect with the most votes can’t take the gift unless someone protects them. Everybody can see how you vote.",
        "Vote for the gift you want the crew to deliver. Your secret move only pays off if the Toy Train wins.",
      ][step];
      card = `<h1>${title}</h1><p>${context}</p><p class="tutorial-tip">${guidance[step]}</p>
      <div class="pick-grid" role="group" aria-label="${title}">${choicesMarkup}</div>
      <p class="tutorial-hint" role="status">${hint}</p>
      ${button("lesson-next", ["", "Lock in my move", "Next: pick a gift", "Cast public vote"][step], "primary", !selected)}`;
    }

    container.innerHTML = `<main class="wrap room-shell"><div class="round-head"><b>Solo tutorial · Step ${step + 1} of 5</b>${step < 4 ? button("lesson-exit", "Exit tutorial", "light") : ""}</div>
      <ol class="round-steps tutorial-steps" aria-label="Tutorial steps">${lesson.map((item, index) => `<li ${step === index ? 'aria-current="step"' : ""}>${index + 1}. ${item}</li>`).join("")}</ol>
      <div class="room-grid"><aside class="world-panel">${workshop(phases[step], crew, "you")}</aside><article class="paper tutorial-card">${card}</article></div></main>`;
    if (focus) {
      window.scrollTo(0, 0);
      const heading = container.querySelector<HTMLElement>("h1")!;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    container
      .querySelector<HTMLElement>("main")!
      .addEventListener("click", (event) => {
        const target = (event.target as Element).closest("button");
        if (!target) return;
        if (target.id === "lesson-exit") {
          onExit();
        } else if (target.dataset.choice) {
          selected = target.dataset.choice;
          hint = "";
          for (const option of container.querySelectorAll<HTMLButtonElement>(
            "[data-choice]",
          )) {
            option.setAttribute("aria-pressed", String(option === target));
          }
          container.querySelector("#lesson-next")?.removeAttribute("disabled");
          container.querySelector(".tutorial-hint")!.textContent = "";
        } else if (target.id === "lesson-next") {
          if (answer[step] && selected !== answer[step]) {
            hint = "Try again. " + guidance[step];
            container.querySelector(".tutorial-hint")!.textContent = hint;
            return;
          }
          choices[step] = selected;
          step++;
          selected = "";
          hint = "";
          render();
        }
      });
  }
  render();
}
