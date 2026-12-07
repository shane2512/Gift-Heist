import { installSfx } from "./sfx.ts";

const query = new URLSearchParams(location.search);
const duel =
  !query.has("play") &&
  !query.has("agents") &&
  !query.has("classic") &&
  !query.has("room") &&
  !query.has("demo") &&
  (query.has("solo") || ["#arena", "#trail", "#stats"].includes(location.hash));
// The solo duel has its own sounds and sound button.
if (!duel) installSfx();

if (query.has("play")) {
  void import("./agent-play.ts");
} else if (query.has("agents")) {
  void import("./agents.ts");
} else if (query.has("classic") || query.has("room") || query.has("demo")) {
  void import("./main.ts");
} else if (duel) {
  void import("./duel/index.ts");
} else {
  void import("./agents.ts");
}
