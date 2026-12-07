import { fighters, type Fighter } from "./combat.ts";

const terrain = [
  "###############",
  "#...F....#...G#",
  "#..##.##.#.#..#",
  "#.....#....#..#",
  "###.#...##....#",
  "#C..#......#..#",
  "#.......#..Y..#",
  "###############",
];
const encounters = {
  F: { name: "Lantern Clearing", fighter: "fox" },
  G: { name: "Holly Grove", fighter: "stag" },
  Y: { name: "Glacier Bank", fighter: "yeti" },
} as const satisfies Record<string, { name: string; fighter: Fighter }>;
export type Position = { x: number; y: number };
export const camp: Position = { x: 1, y: 5 };
export const directions: Record<string, Position> = {
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  right: { x: 1, y: 0 },
};

export function step(position: Position, direction: Position): Position {
  const x = position.x + direction.x;
  const y = position.y + direction.y;
  return terrain[y]?.[x] && terrain[y][x] !== "#" ? { x, y } : position;
}

export function encounterAt({ x, y }: Position) {
  const tile = terrain[y]?.[x];
  return tile && Object.hasOwn(encounters, tile)
    ? encounters[tile as keyof typeof encounters]
    : null;
}

export function trailView(position: Position, busy: boolean) {
  const encounter = encounterAt(position);
  return `<main class="duel-wrap"><div class="duel-title"><div><p>Solo expedition</p><h1>Snowlight Trail</h1></div><a href="#arena" class="duel-mode">Squad &amp; arena</a></div>
  <div class="duel-layout"><section class="duel-display" aria-label="Snowlight Trail map"><canvas id="trail-map" width="360" height="192" aria-hidden="true"></canvas>
  <div class="duel-controls"><p class="duel-dialogue" role="status">${encounter ? encounter.name + ". A " + fighters[encounter.fighter].name + " is up ahead." : "Follow the snowy paths to a marked encounter."}</p>
  ${encounter ? `<button type="button" class="duel-primary" data-action="encounter">${busy ? "Resume battle" : "Challenge " + fighters[encounter.fighter].name}</button>` : ""}</div></section>
  <aside class="duel-settings"><h2>Walk the trail</h2><p class="difficulty-description">Use arrow keys, WASD, or the direction pad.</p>
  <div class="trail-pad">${[
    ["up", "↑"],
    ["left", "←"],
    ["down", "↓"],
    ["right", "→"],
  ]
    .map(
      ([direction, glyph]) =>
        `<button type="button" data-direction="${direction}" aria-label="Move ${direction}">${glyph}</button>`,
    )
    .join("")}</div>
  <h2>Encounters</h2><ul class="trail-key">${Object.values(encounters)
    .map(
      (item) =>
        `<li><span class="${fighters[item.fighter].element.toLowerCase()}">◆</span> ${item.name} <small>${fighters[item.fighter].name}</small></li>`,
    )
    .join("")}</ul></aside></div></main>`;
}

export function paintTrail(root: HTMLElement, position: Position) {
  const ctx = root
    .querySelector<HTMLCanvasElement>("#trail-map")
    ?.getContext("2d");
  if (!ctx) return;
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  terrain.forEach((row, yi) =>
    Array.from(row).forEach((tile, xi) => {
      const x = xi * 24;
      const y = yi * 24;
      box((xi + yi) % 2 ? "#bad0cf" : "#c4d8d4", x, y, 24, 24);
      box("#e6ebe0", x + 3 + ((yi * 5) % 13), y + 3 + ((xi * 7) % 15), 3, 2);
      if (tile === "#") {
        box("#677f8b", x, y + 19, 24, 5);
        box("#3e555e", x + 10, y + 16, 4, 5);
        box("#36575c", x + 3, y + 11, 18, 8);
        box("#426968", x + 5, y + 7, 14, 8);
        box("#5c8980", x + 8, y + 3, 8, 7);
        box("#d4e6db", x + 6, y + 8, 6, 2);
      } else if (tile === "C") {
        box("#694859", x + 3, y + 9, 18, 11);
        box("#dc9b73", x + 5, y + 7, 14, 5);
        box("#fbd085", x + 10, y + 12, 5, 8);
      } else if (Object.hasOwn(encounters, tile)) {
        box("#5b536d", x + 5, y + 5, 14, 14);
        box(
          tile === "F" ? "#f39670" : tile === "G" ? "#a7d685" : "#86d8ec",
          x + 8,
          y + 8,
          8,
          8,
        );
      }
    }),
  );
  const x = position.x * 24,
    y = position.y * 24;
  box("#32243f", x + 7, y + 5, 10, 15);
  box("#ec796e", x + 8, y + 11, 8, 6);
  box("#ffe0a8", x + 9, y + 7, 6, 4);
  box("#ffe4ad", x + 7, y + 4, 10, 3);
}
