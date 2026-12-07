# Gift Heist — Codex Master Prompt

Copy everything below into Codex from the root of the project.

---

You are the lead full-stack engineer and product designer for a hackathon project called **Gift Heist**.

Build and deploy a polished, mobile-first, real-time holiday social-deduction game for the Netlify Unwrapped Week 1 Games theme. The app must use **Netlify Server** as the meaningful backend primitive. Do not implement the game as a browser-only simulation and do not replace the server with only serverless functions.

## Product concept

Gift Heist is a 3–8 player party game. Players join a room from separate browser tabs or phones, receive hidden roles, privately choose actions, publicly vote, and watch the server reveal the outcome. A complete game has three fast rounds and ends with a funny “Holiday Heist Report” showing scores and awards.

The tone is playful, mischievous, festive, and easy to understand in ten seconds. The interface should feel like a Christmas party game show mixed with a suspicious family group chat.

## First actions

Before coding, inspect the repository and determine the existing framework, package manager, build command, and deployment configuration. Reuse the existing setup when possible. If the repository is empty, create a minimal TypeScript web app with a clean structure. Do not introduce a large dependency or a complex design system unless it is already installed.

Read the three project documents in this directory before implementation:

- `01-product-requirements.md`
- `02-technical-spec.md`
- `04-netlify-reference.md`

If either file is not present, create the needed requirements from this prompt before proceeding.

Use Netlify Agent Runners as a development and iteration workflow when available: inspect project context, implement changes, review Deploy Previews, and troubleshoot deployment issues. Do not describe Agent Runners as the runtime multiplayer backend unless the application actually invokes them at runtime. The live game backend must be Netlify Server.

## Non-negotiable technical requirements

1. Use TypeScript.
2. Use Netlify Server in `netlify/server/index.ts` or the project’s equivalent supported server entry point.
3. Keep authoritative room state on the server.
4. Support real-time synchronization with WebSockets if the starter supports them. Otherwise use Server-Sent Events from the Netlify Server plus POST command endpoints.
5. Do not expose roles, objectives, or private actions to other players before reveal.
6. Support three separate browser tabs joining the same room.
7. Use an in-memory room store for the MVP, isolated behind a small state-store interface.
8. Make the server phase timer authoritative. The browser countdown is display-only.
9. Include a `?demo=1` mode that accelerates timers and makes the app easy to demonstrate while still using the real server protocol.
10. Make production deployment on Netlify straightforward and document the required commands.

## MVP behavior

Implement this exact flow:

- Landing page: Create a Heist or Join a Room.
- Host creates a room and receives a six-character room code.
- Players join with the code and a display name.
- Lobby shows connected players, host status, room code, and invite link.
- Host starts when at least three players are present.
- Each player sees a private role screen.
- Each of three rounds has scenario, secret action, public vote, and reveal phases.
- The server broadcasts synchronized phase changes, countdowns, submissions, and reveal results.
- After round three, show scores and special awards.
- Allow the host to start another game.

Use these roles:

- Gift Thief: wants a target gift moved to them.
- Secret Santa: protects a randomly selected player.
- Chaos Elf: wants a tie or the most chaotic outcome.
- Grinch: wants the least-loved gift to win.

Use at least 20 curated funny scenarios, stored locally in a shared TypeScript file. Do not depend on an external AI API for the MVP. Example gifts include an inflatable reindeer, a karaoke microphone, a leaf blower, a suspiciously warm fruitcake, and a 2-meter dancing Santa.

## Server contract

Implement these operations or equivalent routes:

- `POST /api/rooms`
- `POST /api/rooms/:code/join`
- `POST /api/rooms/:code/start`
- `POST /api/rooms/:code/action`
- `POST /api/rooms/:code/vote`
- `POST /api/rooms/:code/restart`
- `GET /api/rooms/:code/stream`

Every request must validate the room, player identity, current phase, and allowed payload. Return useful JSON errors with appropriate status codes. Use opaque reconnect tokens stored in local storage. Reconnecting after a refresh should restore the player to the room.

Public state must include only safe data: player names, connection status, scores, current phase, countdown deadline, scenario, submission progress, reveal data, and public events. A private state response may include the requesting player’s role, objective, and own action.

## UI and visual quality

Create a polished responsive UI, not a raw developer prototype.

Visual direction:

- Dark cranberry or plum background.
- Warm paper-like cards.
- Bright gift-wrap red, mint, gold, and lime accents.
- Playful large headings with highly readable body text.
- Evidence-board motifs, sealed envelopes, gift tags, stamps, and suspicious-player badges.
- CSS and inline SVG are preferred over external asset dependencies.
- Strong mobile portrait layout at 390px wide.
- Desktop layout should look good with three browser tabs side by side.
- Include subtle transitions, but honor `prefers-reduced-motion`.
- Do not use color alone to communicate state.
- All buttons need clear labels and visible focus styles.

Build these screens:

1. Landing screen with Create a Heist, Join a Room, and a three-step explanation.
2. Lobby with large room code, copy invite link, player list, host badge, and start button.
3. Private role envelope screen.
4. Scenario/action screen with gift cards, hidden choices, submission progress, and countdown.
5. Vote screen with an explicit “your vote is public” notice.
6. Reveal screen with dramatic staged reveal and score changes.
7. Final Holiday Heist Report with winner, scores, awards, copy result, play again, and home.

The reveal is the key demo moment. It should show “Evidence collected,” then “The server has decided,” then the result and a humorous narrator message.

## Engineering quality

Keep game rules in pure functions that can be unit tested. Use typed shared models. Keep transport, state management, and UI components separate. Add defensive handling for refreshes, disconnects, duplicate submissions, invalid room codes, full rooms, expired rooms, and a host leaving.

Do not overbuild. Avoid accounts, databases, shopping integrations, voice chat, matchmaking, and AI-generated content until the core multiplayer loop is reliable.

## Required documentation

Create or update:

- `README.md` with product overview, local setup, development commands, Netlify deployment, and demo instructions.
- `docs/submission-copy.md` containing:
  - App name: Gift Heist
  - One-line description: A real-time holiday social-deduction game where friends secretly steal, protect, and sabotage ridiculous gifts.
  - Primitive: Netlify Server
  - Primitive explanation: Netlify Server maintains authoritative game rooms and broadcasts synchronized player joins, countdowns, secret-action submissions, votes, and dramatic round reveals in real time.
- `docs/demo-script.md` with a 60-second judge demo.

## Verification and completion criteria

Run the project’s formatter, type checker, tests, and production build. Fix all errors. If browser automation is available, exercise a room with three browser contexts or tabs. Otherwise provide a clear manual test checklist and test the API with scripts.

Verify that:

- Three players can join the same room.
- The host can start only with at least three players.
- Secret roles and actions remain private before reveal.
- The server advances phases and timers correctly.
- All clients receive the same reveal and final scores.
- Refresh and reconnect work.
- A second game can start.
- Demo mode is faster but still server-backed.
- The Netlify production build recognizes the server entry point.

Do not stop at a plan. Implement the working app, run verification, and leave the repository in a deployable state. At the end, summarize changed files, commands run, known limitations, and the exact deployment command.

---
