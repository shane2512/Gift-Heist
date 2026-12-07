import type { Phase, PublicPlayer } from "../shared/types.ts";
import { environments } from "./environments.ts";

export type Scene =
  "lobby" | "role" | "scenario" | "action" | "vote" | "reveal" | "finished";

export const rooms: Record<Scene, string> = {
  lobby: "Loading Bay",
  role: "Mail Room",
  scenario: "Gift Vault",
  action: "Gift Vault",
  vote: "Crew Table",
  reveal: "Delivery Dock",
  finished: "Break Room",
};
const outfits = [
  ["#ed666e", "#9f3f66"],
  ["#6ad7bf", "#387998"],
  ["#f2bd65", "#a56459"],
  ["#b493f0", "#674eab"],
  ["#70a9ee", "#3f65a5"],
  ["#ed90b5", "#a4517c"],
  ["#b2d474", "#627c59"],
  ["#f18c59", "#a85161"],
];
const skin = ["#f5c293", "#b47455", "#e4a46d", "#9e654d"];

export function giftSprite(index: number) {
  const [color, shadow] = outfits[index % outfits.length];
  return `<svg class="pixel-gift" viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges">${parcel(2, 2, color, shadow)}</svg>`;
}
function parcel(x: number, y: number, color: string, shadow: string) {
  return `<g transform="translate(${x} ${y})"><path fill="#17192d" d="M2 1h6v3h4V1h6v6h2v6h-2v7H2v-7H0V7h2z"/><path fill="${color}" d="M2 8h16v4H2zm2 5h12v5H4z"/><path fill="${shadow}" d="M4 16h12v2H4z"/><path fill="#ffe29c" d="M4 3h3v3h2v2h2V6h2V3h3v3h-3v3h-2v9H9V9H7V6H4z"/></g>`;
}

export function avatar(index: number) {
  const [coat, shadow] = outfits[index % outfits.length];
  const face = skin[index % skin.length];
  return `<svg class="pixel-avatar" viewBox="0 0 32 34" aria-hidden="true" shape-rendering="crispEdges"><path fill="#121725" d="M9 3h13v3h4v5h3v4h-3v11h2v4h-3v3h-9v-3h-2v3H5v-3H3v-5h3V15H3v-4h3V7h3z"/><path fill="#35263d" d="M6 27h7v4H6zm13 0h6v4h-6z"/><path fill="${shadow}" d="M7 19h18v8h-7v2h-4v-2H7z"/><path fill="${coat}" d="M9 18h14v6H9zm-4 4h3v4H5zm19 0h3v4h-3zM9 7h14v5H7V9h2zm3-4h9v4h-9z"/><path fill="#fcf0d6" d="M5 11h22v3H5zm6-9h5v4h-5z"/><path fill="${face}" d="M8 14h16v5H8z"/><path fill="#282336" d="M11 15h2v2h-2zm8 0h2v2h-2z"/><path fill="#ffe19a" d="M11 19h10v3h-3v4h-3v-4h-4z"/><path fill="#fff1cc" d="M21 5h2v2h-2z"/></svg>`;
}

function furniture(phase: Phase) {
  if (phase === "vote" || phase === "finished") {
    return `<path d="M167 111h166v11h12v51h-12v10H167v-10h-12v-51h12z" fill="#151b2e"/><path d="M170 114h160v12h10v43h-10v10H170v-10h-10v-43h10z" fill="#a65555"/><path d="M173 115h154v11h10v32h-10v10H173v-10h-10v-32h10z" fill="#cf7962"/><path d="M179 125h142v33H179z" fill="#a85453"/><path d="M216 125h68v33h-68z" fill="#dec6af"/><path d="M245 132h10v6h6v7h-6v6h-10v-6h-6v-7h6z" fill="#a78ea8"/>`;
  }
  if (phase === "role") {
    return `<path d="M177 114h146v65H177z" fill="#131c2f"/><path d="M182 117h136v57H182z" fill="#7e4d58"/><path d="M182 117h136v42H182z" fill="#bd8064"/><path d="M188 123h124v30H188z" fill="#a36359"/>${[203, 238, 274].map((x) => `<path fill="#f7dfb0" d="M${x} 130h24v17h-24z"/><path d="m${x} 130 12 8 12-8" stroke="#bd877d" fill="none"/>`).join("")}`;
  }
  return `<path d="M155 122h190v52H155z" fill="#151b2e"/><path d="M159 124h182v46H159z" fill="#4d4771"/><path d="M159 124h182v34H159z" fill="#777299"/><path d="M163 126h174v3H163z" fill="#9692b2"/><path d="M163 160h174v4H163z" fill="#eab96e"/>${parcel(184, 131, "#e87781", "#af5465")}${parcel(240, 131, "#78cbb0", "#4d8f8c")}${parcel(296, 131, "#efbc6c", "#bd8282")}`;
}

function scenery(phase: Phase, environment: (typeof environments)[number]) {
  const { floor, wall, fixtures } = environment;
  return `<svg class="workshop-art" viewBox="0 0 500 250" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges">
<defs><pattern id="workshop-floor" width="48" height="24" patternUnits="userSpaceOnUse"><path fill="${floor[0]}" d="M0 0h48v24H0z"/><path fill="${floor[1]}" d="M0 0h24v24H0z"/><path d="M0 0h48M0 12h48M0 0v12m24 0v12" stroke="${floor[2]}" fill="none"/></pattern></defs>
<path fill="#14192c" d="M0 0h500v250H0z"/><path fill="url(#workshop-floor)" d="M8 64h484v177H8z"/><path fill="#263047" d="M8 8h484v57H8z"/><path fill="${wall[1]}" d="M8 8h484v6H8zm0 47h484v7H8z"/><path fill="${wall[0]}" d="M14 15h472v39H14z"/>
<path fill="#20364d" d="M179 18h142v35H179z"/><path fill="#6c8ea6" d="M185 21h130v27H185z"/><path fill="#b0e1de" d="M187 22h126v4H187zm0 19h126v5H187z"/><path fill="#587d94" d="M227 22h3v24h-3zm43 0h3v24h-3z"/><path fill="#dfefe0" d="M193 33h3v3h-3zm23-4h3v3h-3zm26 4h3v3h-3zm16-5h3v3h-3zm31 6h3v3h-3zm14-6h3v3h-3z"/>
<path fill="#71808c" d="M8 69h5v164H8zm479 0h5v164h-5zM8 233h484v5H8z"/><path fill="#9e755c" d="M29 190h34v28H29zm408 0h34v28h-34z"/><path fill="#c49b73" d="M31 192h30v7H31zm408 0h30v7h-30z"/><path fill="#674a52" d="M31 207h30v5H31zm408 0h30v5h-30z"/><path fill="#d6ba88" d="M43 190h5v27h-5zm408 0h5v27h-5z"/>
${fixtures}
<path d="M128 103h244v95H128z" fill="#273348" stroke="#526078" stroke-width="2" stroke-dasharray="4 4"/>
${furniture(phase)}
</svg>`;
}

const positions = [
  [27, 44],
  [43, 38],
  [57, 38],
  [73, 44],
  [73, 75],
  [57, 80],
  [43, 80],
  [27, 75],
];
const showcase = [0, 1, 2, 3].map((index) => ({
  id: String(index),
  name: "",
  connected: true,
  host: false,
  score: 0,
  submitted: false,
}));

export function workshop(
  phase: Scene,
  players: PublicPlayer[] = showcase,
  self = "",
  escape: (name: string) => string = (name) => name,
  environmentIndex = 0,
) {
  const environment = environments[environmentIndex % environments.length];
  return `<figure class="workshop workshop-${phase}"><figcaption><span class="world-light" aria-hidden="true"></span><span>${rooms[phase]}${phase !== "lobby" && phase !== "finished" ? `<small class="world-location">${environment.name}</small>` : ""}</span>${self ? `<span class="world-crew">${players.filter((player) => player.connected).length}/${players.length} online</span>` : ""}</figcaption>
  <div class="workshop-map">${scenery(phase, environment)}${players
    .map((player, index) => {
      const [x, y] = positions[index];
      const own = self === player.id;
      const playerName = escape(player.name);
      const label = playerName
        ? `<span class="world-name" title="${playerName}">${own ? "You" : playerName}${player.submitted ? ' <span class="world-ready" aria-label="ready">✓</span>' : ""}</span>`
        : "";
      const playerArt = avatar(index) + label;
      const canSelect =
        phase === "vote" &&
        !own &&
        !players.find((member) => member.id === self)?.submitted;
      return `<div class="world-player ${own ? "world-self" : ""} ${player.connected ? "" : "world-offline"}" style="--x:${x}%;--y:${y}%" ${playerName ? "" : 'aria-hidden="true"'}>${canSelect ? `<button class="world-target" type="button" data-suspect="${escape(player.id)}" aria-label="Select ${playerName} as suspect">${playerArt}</button>` : playerArt}</div>`;
    })
    .join("")}</div></figure>`;
}
