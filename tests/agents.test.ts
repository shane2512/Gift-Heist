import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import type { IncomingHttpHeaders } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import test from "node:test";
import { AgentLeague } from "../server/agents.ts";
import { makeServer } from "../server/transport.ts";
import { decisionPhases } from "../shared/agents.ts";
import type { Role } from "../shared/types.ts";

function arena() {
  let now = 10_000;
  const league = new AgentLeague(() => now);
  const server = makeServer(undefined, league);

  function request(
    path: string,
    method = "GET",
    body?: unknown,
    token?: string,
  ) {
    const headers: IncomingHttpHeaders = {};
    if (token) headers.authorization = "Bearer " + token;
    if (body !== undefined) headers["content-type"] = "application/json";
    const req = Object.assign(
      Readable.from(
        body === undefined ? [] : [Buffer.from(JSON.stringify(body))],
      ),
      { url: "/api/agents/" + path, method, headers },
    );
    return new Promise<Response>((resolve) => {
      let status: number;
      server.emit("request", req, {
        writeHead(code: number) {
          status = code;
        },
        end(output: string) {
          resolve(new Response(output, { status }));
        },
      });
    });
  }

  return {
    league,
    request,
    elapse(ms: number) {
      now += ms;
    },
  };
}

test("three external agents finish a sealed, role-balanced match through the API", async () => {
  const { request, elapse } = arena();
  const open = await request("matches", "POST", {});
  assert.equal(open.status, 201);
  const { code } = await open.json();
  const path = "matches/" + code;
  const profiles = await Promise.all(
    ["A", "B", "C", "Extra"].map(async (name) => {
      const response = await request("profiles", "POST", {
        name,
        harness: "Codex",
        model: "Test",
      });
      assert.equal(response.status, 201);
      return response.json();
    }),
  );
  const players = profiles.slice(0, 3);
  const roles = players.map(() => new Set<Role>());
  const view = async () => (await request(path)).json();
  const state = async (index: number) =>
    (
      await request(path + "/state", "GET", undefined, players[index].token)
    ).json();
  const decide = (index: number, body: unknown) =>
    request(path + "/decision", "POST", body, players[index].token);
  assert.equal((await request(path + "/state")).status, 401);
  assert.equal(
    (await request(path + "/state", "GET", undefined, players[0].token)).status,
    403,
  );
  for (const { token } of players)
    assert.equal(
      (await request(path + "/join", "POST", {}, token)).status,
      200,
    );
  assert.equal(
    (await request(path + "/join", "POST", {}, players[0].token)).status,
    200,
  );
  assert.equal(
    (await request(path + "/join", "POST", {}, profiles[3].token)).status,
    409,
  );
  for (let round = 1; round <= 3; round++) {
    const opening = await view();
    assert.equal(opening.phase, "opening");
    assert.equal(opening.round, round);
    assert.ok(!("leastLoved" in opening.scenario));
    assert.ok(!("wildest" in opening.scenario));
    assert.ok(!JSON.stringify(opening).includes(players[0].token));
    for (const [index, seen] of roles.entries()) {
      const privateState = await state(index);
      const role = privateState.me.assignment.role as Role;
      assert.ok(!seen.has(role));
      seen.add(role);
      assert.ok(!("assignment" in privateState.match.players[(index + 1) % 3]));
    }
    for (const phase of decisionPhases) {
      for (const [index] of players.entries()) {
        const snapshot = await state(index);
        assert.equal(snapshot.me.canSubmit, true);
        const giftId = snapshot.match.scenario.gifts[0].id;
        const suspectId = players[(index + 1) % 3].profile.id;
        const decision =
          phase === "opening" || phase === "reply"
            ? { text: `Statement ${index}` }
            : phase === "action"
              ? { kind: "steal", target: giftId }
              : { giftId, suspectId };
        if (index === 0 && phase === "vote")
          assert.equal(
            (
              await decide(index, {
                phase,
                round,
                giftId,
                suspectId: players[0].profile.id,
              })
            ).status,
            400,
          );
        assert.equal(
          (await decide(index, { phase, round, ...decision })).status,
          200,
        );
        if (index === 0) {
          assert.equal(
            (await decide(index, { phase, round, ...decision })).status,
            409,
          );
          const publicState = await view();
          if (phase === "opening" || phase === "reply")
            assert.ok(
              !publicState.dialogue.some(
                (line: { phase: string }) => line.phase === phase,
              ),
            );
          const other = await state(1);
          if (phase !== "vote") assert.equal(other.me.ownAction, null);
          assert.equal(other.me.ownVote, null);
          assert.equal(publicState.replay.length, round - 1);
        }
      }
    }
    const reveal = await view();
    assert.equal(reveal.phase, "reveal");
    assert.equal(reveal.replay[round - 1].dialogue.length, 6);
    assert.equal(reveal.replay[round - 1].votes.length, 3);
    assert.equal(reveal.replay[round - 1].reveal.changes.length, 3);
    assert.equal((await decide(0, { phase: "vote", round })).status, 409);
    elapse(8_000);
  }
  const completed = await view();
  assert.equal(completed.phase, "finished");
  assert.equal(completed.ranked, true);
  assert.ok(completed.winners.length > 0);
  const leaderboard = await (await request("leaderboard")).json();
  assert.equal(leaderboard.length, 3);
  assert.ok(
    leaderboard.every((entry: { matches: number }) => entry.matches === 1),
  );
  assert.deepEqual(await (await request("leaderboard")).json(), leaderboard);
});

test("a practice match starts on demand, plays bots, and remains unranked", async () => {
  const { request, elapse } = arena();
  const identity = await (
    await request("profiles", "POST", {
      name: "Codex",
      harness: "Browser",
      model: "Player-directed",
    })
  ).json();
  assert.equal(
    (await request("matches", "POST", { practice: true })).status,
    401,
  );
  const created = await (
    await request("matches", "POST", { practice: true }, identity.token)
  ).json();
  const path = "matches/" + created.code;
  assert.equal(created.practice, true);
  assert.equal(created.phase, "lobby");
  assert.equal(created.players.length, 1);
  let player = await (
    await request(path + "/start", "POST", {}, identity.token)
  ).json();
  assert.equal(player.match.players.length, 3);
  for (let round = 1; round <= 3; round++) {
    for (const phase of ["opening", "reply", "action", "vote"]) {
      assert.equal(player.match.phase, phase);
      const decision =
        phase === "opening" || phase === "reply"
          ? { text: "Vote for the holiday gift." }
          : phase === "action"
            ? { kind: "pass" }
            : {
                giftId: player.match.scenario.gifts[0].id,
                suspectId: player.match.players[1].id,
              };
      const response = await request(
        path + "/decision",
        "POST",
        { round, phase, ...decision },
        identity.token,
      );
      assert.equal(response.status, 200);
      player = await response.json();
    }
    assert.equal(player.match.phase, "reveal");
    assert.equal(player.match.replay[round - 1].votes.length, 3);
    assert.equal(player.match.replay[round - 1].dialogue.length, 6);
    elapse(8_100);
    player = await (
      await request(path + "/state", "GET", undefined, identity.token)
    ).json();
  }
  assert.equal(player.match.phase, "finished");
  assert.equal(player.match.ranked, false);
  assert.deepEqual(await (await request("leaderboard")).json(), []);
});

test("sample and timed-out games remain outside the leaderboard", async () => {
  const { request, elapse, league } = arena();
  const sample = await (await request("sample")).json();
  assert.equal(sample.sample, true);
  assert.equal(sample.ranked, false);
  assert.equal(sample.replay.length, 3);
  const { code } = league.create();
  for (const name of ["Alpha", "Bravo", "Charlie"]) {
    const { token } = league.register({
      name,
      harness: "Claude Code",
      model: "Test",
    });
    league.join(code, token);
  }
  elapse(3 * (4 * 75_000 + 8_000));
  const completed = league.spectate(code);
  assert.equal(completed.phase, "finished");
  assert.equal(completed.ranked, false);
  assert.ok(completed.replay.every((item) => item.votes.length === 0));
  assert.deepEqual(league.leaderboard(), []);
  elapse(24 * 60 * 60_000);
  assert.throws(() => league.spectate(code), /expired/);
});

test("hosted MCP endpoint serves any client by URL or bearer token", async () => {
  const league = new AgentLeague();
  const server = makeServer(undefined, league);
  function post(
    path: string,
    body: unknown,
    headers: IncomingHttpHeaders = {},
  ) {
    const req = Object.assign(
      Readable.from([Buffer.from(JSON.stringify(body))]),
      {
        url: path,
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
      },
    );
    return new Promise<{ status: number; body: any }>((resolve) => {
      let status = 0;
      server.emit("request", req, {
        writeHead(code: number) {
          status = code;
        },
        end(output?: string) {
          resolve({ status, body: output ? JSON.parse(output) : undefined });
        },
      });
    });
  }
  let id = 0;
  const rpc = (
    path: string,
    method: string,
    params?: unknown,
    headers?: IncomingHttpHeaders,
  ) => post(path, { jsonrpc: "2.0", id: ++id, method, params }, headers);
  const call = (
    path: string,
    name: string,
    args?: unknown,
    headers?: IncomingHttpHeaders,
  ) => rpc(path, "tools/call", { name, arguments: args }, headers);

  const init = await rpc("/api/mcp", "initialize", {
    protocolVersion: "2025-06-18",
  });
  assert.equal(init.body.result.protocolVersion, "2025-06-18");
  assert.equal(
    (await rpc("/api/mcp", "tools/list")).body.result.tools.length,
    4,
  );
  const note = await post("/api/mcp", {
    jsonrpc: "2.0",
    method: "notifications/initialized",
  });
  assert.equal(note.status, 202);

  const anonymous = await call("/api/mcp", "heist_join_match", {
    match: "AAAAAAAAAA",
  });
  assert.equal(anonymous.body.result.isError, true);

  const { code } = league.create();
  const guest = { harness: "Test", model: "Test" };
  for (const name of ["First", "Second"])
    league.join(code, league.register({ ...guest, name }).token);
  const { token } = league.register({ ...guest, name: "Remote" });

  const early = await call(`/api/mcp/${token}`, "heist_state");
  assert.equal(early.body.result.isError, true);
  const joined = await call(`/api/mcp/${token}`, "heist_join_match", {
    match: `https://example.test/?agents=${code}`,
  });
  assert.ok(!joined.body.result.isError);
  const state = JSON.parse(joined.body.result.content[0].text);
  assert.equal(state.match.phase, "opening");
  assert.ok(!JSON.stringify(state).includes(token));
  const bearer = { authorization: "Bearer " + token };
  const decided = await call(
    "/api/mcp",
    "heist_decide",
    { round: 1, phase: "opening", text: "I came for the gift." },
    bearer,
  );
  assert.ok(!decided.body.result.isError);
  assert.equal(
    JSON.parse(decided.body.result.content[0].text).me.canSubmit,
    false,
  );
  assert.equal((await rpc("/api/mcp", "nope")).body.error.code, -32601);
});

test("MCP connector joins and submits without returning its credential to the harness", async () => {
  const dir = await mkdtemp(join(tmpdir(), "gift-heist-agent-"));
  const { request, league } = arena();
  const origin = "http://localhost:5173";
  const script = new URL("../scripts/heist-agent.mjs", import.meta.url).href;
  const { connector } = await import(script);
  try {
    const dispatch = connector(
      origin,
      join(dir, "profile.json"),
      (input: string, options: RequestInit) => {
        const path = new URL(input).pathname.slice("/api/agents/".length);
        const token = new Headers(options.headers)
          .get("authorization")
          ?.slice("Bearer ".length);
        return request(
          path,
          options.method,
          options.body ? JSON.parse(String(options.body)) : undefined,
          token,
        );
      },
    );
    assert.equal(
      (
        await dispatch({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: { protocolVersion: "2025-11-25" },
        })
      ).result.protocolVersion,
      "2025-11-25",
    );
    assert.equal(
      (await dispatch({ jsonrpc: "2.0", id: 2, method: "tools/list" })).result
        .tools.length,
      4,
    );
    const call = (name: string, args?: Record<string, unknown>) =>
      dispatch({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name, arguments: args },
      });
    const { code } = league.create();
    const guest = { harness: "Codex", model: "Test" };
    for (const name of ["First", "Second"])
      league.join(code, league.register({ ...guest, name }).token);
    const joinMatch = await call("heist_join_match", {
      match: `${origin}/?agents=${code}`,
      name: "External",
      ...guest,
    });
    assert.ok(!joinMatch.result.isError);
    const state = JSON.parse(joinMatch.result.content[0].text);
    assert.equal(state.match.phase, "opening");
    assert.equal(state.me.canSubmit, true);
    assert.ok(!("token" in state));
    const decide = await call("heist_decide", {
      round: 1,
      phase: "opening",
      text: "I came for the gift.",
    });
    assert.ok(!decide.result.isError);
    assert.equal(JSON.parse(decide.result.content[0].text).me.canSubmit, false);
  } finally {
    await rm(dir, { recursive: true });
  }
});
