# Gift Heist — Product Requirements Document

## 1. Product summary

**Gift Heist** is a fast, funny, real-time holiday social-deduction party game for 3–8 players. Players join the same room from separate phones or browser tabs, receive secret roles, choose hidden actions, and watch the game resolve live through a dramatic “Holiday Heist Report.”

The experience should feel like a Christmas party game show mixed with a suspicious family group chat. A complete game should take about 3–5 minutes.

## 2. Hackathon fit

- **Theme:** Games
- **Featured Netlify primitive:** Netlify Server
- **Required proof:** The app must use a long-lived Netlify Server backend for room state, player state, round timers, actions, votes, and real-time updates.
- **Primary judging goals:** Creativity, meaningful use of Netlify Server, and polish.

## 3. Target users

Friends, families, classmates, and hackathon judges who want a game that can be started instantly without creating accounts or installing an app.

## 4. Core player experience

1. A host creates a room and receives a short join code.
2. Other players enter the code and choose playful display names.
3. The host starts the game when 3–8 players are ready.
4. Every player receives a hidden role.
5. The game displays a ridiculous gift scenario.
6. Players privately choose an action.
7. Players vote on a public question or suspect.
8. The server resolves the round and broadcasts the result to everyone.
9. Three rounds produce a final ranking and a shareable result card.

## 5. Secret roles for MVP

Use four role types. Assign roles randomly, with at least one Gift Thief in every game.

- **Gift Thief:** secretly wants a target gift moved to them. Scores when their objective succeeds.
- **Secret Santa:** protects a randomly selected player. Scores when that player avoids the worst outcome.
- **Chaos Elf:** scores when the final vote is tied or when the most chaotic option wins.
- **Grinch:** wants the lowest-rated or least-loved gift to win. Scores when the group chooses it.

If the room has fewer than four players, duplicate roles while keeping one Gift Thief.

## 6. Round structure

Each game has three rounds:

### Phase A: Scenario
Show one scenario card with three fictional gifts and a short setup. Example:

> The office Secret Santa accidentally bought three identical gifts: a karaoke microphone, a leaf blower, and a 2-meter inflatable reindeer. Which gift should be “accidentally” delivered to the boss?

### Phase B: Secret action
Each player chooses one action privately. Example actions:

- Steal Gift A
- Steal Gift B
- Steal Gift C
- Protect another player
- Cause maximum chaos
- Pass and look innocent

### Phase C: Public vote
Players answer a public question, such as:

> Who is most likely to be hiding the inflatable reindeer?

### Phase D: Reveal
The server resolves the actions and publishes:

- The winning gift or outcome
- The player affected by the heist
- Role-based scoring changes
- A humorous narrator message
- A short “evidence” list explaining the result

## 7. MVP requirements

### Room and lobby

- Create a room.
- Join a room with a six-character code.
- Choose a display name.
- Show connected players and ready state.
- Host can start when at least 3 players are present.
- Show a clear “copy invite link” button.

### Game

- Three deterministic phases per round.
- Server-authoritative state.
- Hidden roles and actions must never be sent to other players before reveal.
- A visible countdown for each phase.
- Reconnect support using a local player token.
- Host can restart the game after completion.

### Results

- Live reveal animation.
- Player scores and fun labels such as “Mastermind,” “Professional Suspect,” or “Human Plot Twist.”
- Final result card that can be copied or downloaded as an image if feasible.
- “Play again” button.

### Accessibility and usability

- Keyboard navigable controls.
- Strong color contrast.
- Never rely on color alone to communicate state.
- Clear text labels for icons.
- Responsive layout for mobile portrait screens.
- Reduced-motion mode using `prefers-reduced-motion`.

## 8. Out of scope for MVP

Do not build these before the core game works:

- User accounts
- Persistent profiles
- Real shopping links
- Voice chat
- Moderation dashboard
- Custom role editor
- AI-generated scenarios
- Public matchmaking
- Native mobile apps

## 9. Success criteria

A judge should be able to understand the game within 10 seconds and join a live game within 30 seconds. A complete game must work with three browser tabs. The Netlify Server connection must be obvious from the live synchronized countdown, player list, actions, and reveal.

## 10. Demo script

Open three browser tabs. Create a room in the first tab and join from the other two. Start the game, show each secret role, submit actions, cast votes, and trigger the real-time reveal. Complete the game or use a demo shortcut to reach the final score card. End by showing the shareable “Holiday Heist Report.”

## 11. Submission copy

**App name:** Gift Heist

**One-line description:** A real-time holiday social-deduction game where friends secretly steal, protect, and sabotage ridiculous gifts.

**Netlify primitive:** Netlify Server

**How it is used:** Netlify Server maintains authoritative game rooms and broadcasts synchronized player joins, countdowns, secret-action submissions, votes, and dramatic round reveals in real time.

## 12. Official Netlify references

- [Netlify Agent Runners](https://docs.netlify.com/build/build-with-ai/agent-runners/overview/?utm_source=unwrapped&utm_medium=microsite&utm_campaign=netlify-unwrapped-2026&utm_content=week-card) are the recommended AI-assisted development and iteration workflow.
- [Netlify Server](https://docs.netlify.com/build/server/?utm_source=unwrapped&utm_medium=microsite&utm_campaign=netlify-unwrapped-2026&utm_content=week-card) is the runtime backend and the featured primitive used by the live game.
