# Gift Heist — Netlify Primitive Reference

## Official documentation

- [Netlify Agent Runners](https://docs.netlify.com/build/build-with-ai/agent-runners/overview/?utm_source=unwrapped&utm_medium=microsite&utm_campaign=netlify-unwrapped-2026&utm_content=week-card)
- [Netlify Server](https://docs.netlify.com/build/server/?utm_source=unwrapped&utm_medium=microsite&utm_campaign=netlify-unwrapped-2026&utm_content=week-card)

## How to use both technologies

### Netlify Agent Runners: build and iterate faster

Agent Runners are the development workflow. Use them to ask an AI coding agent to inspect the project, create or modify code, review deployment configuration, troubleshoot failed deploys, and iterate through Deploy Previews.

For this project, the Codex agent should use the project requirements and technical specification as its context. A useful first Agent Runner instruction is:

> Read `01-product-requirements.md`, `02-technical-spec.md`, and `04-netlify-reference.md`. Inspect the existing repository, preserve its framework where practical, and implement Gift Heist as a polished real-time game using Netlify Server as the runtime backend. Do not replace the server requirement with a browser-only mock.

Agent Runners are not the game’s multiplayer backend. They help build and maintain the application.

### Netlify Server: the app’s runtime backend

Netlify Server is the feature Gift Heist should demonstrate in the live app. It should own the authoritative state for rooms, players, roles, actions, votes, timers, scoring, and reveals.

Use it for:

- Room creation and joining.
- Maintaining player connections.
- Synchronizing lobby and game state.
- Managing server-authoritative phase timers.
- Receiving secret actions and public votes.
- Resolving rounds.
- Broadcasting reveal events.
- Supporting reconnects and a second game in the same room.

Netlify Server is a good fit because it supports long-lived backend processes, multiple requests per instance, persistent in-memory state during an instance’s lifetime, and real-time connections such as WebSockets or Server-Sent Events. The technical implementation should still keep the state layer small and replaceable because the hackathon MVP uses in-memory storage.

## What to say in the submission

**Featured Netlify primitive:** Netlify Server

**Usage explanation:**

> Gift Heist uses Netlify Server as its authoritative real-time game backend. It maintains multiplayer rooms, hidden roles, round timers, secret actions, votes, scores, and synchronized reveal events across every player’s device.

**Development workflow note:**

> We used Netlify Agent Runners to accelerate implementation, inspect the project context, iterate on the UI, and validate the Netlify deployment while keeping the game logic and multiplayer state on Netlify Server.

## Important distinction

Do not claim Agent Runners are powering the real-time game unless the implementation actually calls an Agent Runner service at runtime. The app’s judging proof should focus on Netlify Server. Agent Runners should be described as the build and iteration workflow.
