# Gift Heist — Technical Specification

## 1. Recommended stack

Use a small TypeScript web application with a mobile-first UI. Prefer React with Vite if the Codex environment is already configured for it. Use plain CSS or a lightweight CSS system rather than spending time configuring a large design system.

The backend must be a Node.js server deployed through Netlify Server. Use WebSockets for room events if supported by the project setup. If the available starter cannot expose WebSockets cleanly, use Server-Sent Events for server-to-client updates plus ordinary POST requests for commands. Do not replace the Netlify Server requirement with only serverless functions.

Suggested structure:

```text
src/
  app/
  components/
  game/
  styles/
netlify/
  server/index.ts
shared/
  types.ts
  scenarios.ts
  game-rules.ts
public/
  sounds/
```

The exact framework may vary, but the public behavior and server boundary must remain the same.

## 2. Runtime architecture

The browser renders the lobby and game screens. It keeps only the local player token, display name, room code, and a cached view of the latest public state. The server is authoritative for room membership, roles, timers, phase transitions, submitted actions, votes, scoring, and reconnection.

The server should maintain an in-memory `Map<string, Room>` for the MVP. This is acceptable for a hackathon demo. Clearly isolate the state store behind a small interface so it can later be replaced by Netlify Database or another persistent store.

Each room should contain:

```ts
interface Room {
  id: string;
  hostPlayerId: string;
  status: "lobby" | "playing" | "finished";
  players: Map<string, Player>;
  roundNumber: number;
  phase: "lobby" | "scenario" | "action" | "vote" | "reveal" | "finished";
  scenario: Scenario | null;
  phaseEndsAt: number | null;
  publicEvents: GameEvent[];
  connections: Map<string, Connection>;
}

interface Player {
  id: string;
  name: string;
  connected: boolean;
  role: Role | null;
  score: number;
  secretObjective: string | null;
  submittedAction: Action | null;
  submittedVote: string | null;
}
```

Do not serialize roles, secret objectives, or other players’ private actions into public state.

## 3. API and real-time protocol

Implement these commands:

- `POST /api/rooms` creates a room and returns `{ roomCode, playerId, reconnectToken }`.
- `POST /api/rooms/:code/join` joins a room and returns the player identity and public room state.
- `POST /api/rooms/:code/start` starts the game. Only the host may call it.
- `POST /api/rooms/:code/action` submits the current player’s hidden action.
- `POST /api/rooms/:code/vote` submits the current player’s public vote.
- `POST /api/rooms/:code/restart` resets the room after a finished game. Only the host may call it.
- `GET /api/rooms/:code/stream` opens an SSE connection for public room events when WebSockets are unavailable.

Each command must validate:

- The room exists.
- The player token belongs to the room.
- The player is allowed to perform that command in the current phase.
- The submitted value is one of the allowed values for the current scenario.
- A player cannot submit twice unless the UI explicitly supports changing a submission before the phase closes.

Public state updates should include:

```ts
interface PublicRoomState {
  roomCode: string;
  status: Room["status"];
  phase: Room["phase"];
  roundNumber: number;
  totalRounds: 3;
  phaseEndsAt: number | null;
  players: Array<{
    id: string;
    name: string;
    connected: boolean;
    score: number;
    hasSubmitted: boolean;
  }>;
  scenario: PublicScenario | null;
  reveal: Reveal | null;
  events: GameEvent[];
}
```

Send a private state update only to the requesting player. It may include that player’s role, objective, and private action.

## 4. Game engine

Put game logic in pure functions so it can be tested without a server:

```ts
assignRoles(players: Player[], randomSeed?: number): AssignedRoles
getScenario(roundNumber: number, randomSeed?: number): Scenario
resolveRound(room: Room): RoundResolution
calculateFinalAwards(players: Player[]): FinalAward[]
```

A phase timer must be server-controlled. When the timer expires, the server should automatically advance the phase. If every player submits early, advance immediately after a short reveal buffer. The client countdown is display-only and must not decide the outcome.

For the demo, use 20 curated scenarios in `shared/scenarios.ts`. Each scenario should include three gift options, a public question, allowed actions, and a short set of possible reveal messages.

Example scenario type:

```ts
interface Scenario {
  id: string;
  title: string;
  prompt: string;
  gifts: Array<{ id: string; name: string; description: string }>;
  voteQuestion: string;
  actions: Array<{ id: string; label: string; description: string }>;
}
```

Use a seeded random generator per room so a replay can be debugged. Do not use `Math.random()` in multiple unrelated places without recording the outcome.

## 5. Security and privacy rules

This is a party-game prototype, not a security-critical system, but hidden information must be respected. Never include a player’s role or action in a broadcast event. Use opaque reconnect tokens stored in local storage. Sanitize display names and cap them at 20 characters. Limit room codes to uppercase letters and numbers while avoiding ambiguous characters such as `I`, `O`, `0`, and `1`.

Apply simple abuse protections: cap room size at eight players, reject oversized request bodies, and expire inactive rooms after approximately 30 minutes.

## 6. UI screens

### Landing screen

Show the logo, a one-sentence explanation, and two prominent actions: “Create a Heist” and “Join a Room.” Include a small “How it works” section with three steps.

### Lobby screen

Show the room code in a large copyable card, the invite URL, connected players, host badge, and a start button. Include playful waiting text that changes as people join.

### Private role screen

Show the player’s role in a sealed-envelope visual. Require a deliberate “I understand” action before showing the scenario.

### Scenario and action screen

Show the scenario, gift cards, action options, player submission progress, and synchronized countdown. Keep private action choices visually distinct from public votes.

### Vote screen

Show the public question and player cards. Make it obvious that the choice is public while the action was private.

### Reveal screen

Use a short sequence: “Evidence collected,” “The server has decided,” then the result. Reveal the winning action, score changes, and one humorous narrator line. The reveal should work without audio.

### Final report screen

Show the winner, all scores, special awards, a memorable sentence for the group, and buttons for “Play again,” “Copy result,” and “Back to home.”

## 7. Visual direction

Use a dark cranberry background, warm paper cards, bright gift-wrap accents, and a lime or mint highlight for live status. Typography should be playful for headings and highly readable for body text. Use CSS gradients, icons, and simple SVG illustrations instead of relying on external image downloads.

The interface must look intentional on a 390px-wide phone and a desktop browser. Use transitions for phase changes, but honor reduced-motion preferences.

## 8. Demo mode

Add a clearly labeled `?demo=1` mode for judges. Demo mode may provide seeded sample names and accelerate timers, but it must still exercise the real server protocol. It must not fake the multiplayer result entirely in the browser.

Provide an optional “Fill demo room” action that creates three bot-like participants only if implementing it does not weaken the real multiplayer path.

## 9. Testing checklist

Test the following before submission:

- Three separate tabs can create, join, and start a room.
- The host restriction works.
- Roles are private before reveal.
- Actions and votes are accepted only in the correct phase.
- The countdown is synchronized across tabs.
- Automatic phase advancement works when time expires.
- Early completion works when all players submit.
- Refreshing a tab reconnects the same player.
- A disconnected player is visibly marked.
- The final report is consistent across all clients.
- A second game can be started without restarting the server.
- The app is usable on a narrow mobile viewport.
- The production Netlify deployment can reach the server endpoint.

## 10. Delivery checklist

Before finishing, provide:

1. A working production URL.
2. A short README with local setup and deployment instructions.
3. A short explanation of how Netlify Server is used.
4. A demo script for judges.
5. The final submission text from the product requirements document.
6. A note explaining any intentional MVP limitations.

## 11. Official references

- [Netlify Agent Runners](https://docs.netlify.com/build/build-with-ai/agent-runners/overview/?utm_source=unwrapped&utm_medium=microsite&utm_campaign=netlify-unwrapped-2026&utm_content=week-card): use for AI-assisted project creation, code changes, Deploy Preview iteration, and deployment troubleshooting.
- [Netlify Server](https://docs.netlify.com/build/server/?utm_source=unwrapped&utm_medium=microsite&utm_campaign=netlify-unwrapped-2026&utm_content=week-card): use as the long-lived, real-time backend for the multiplayer game.
