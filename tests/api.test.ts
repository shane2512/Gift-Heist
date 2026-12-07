import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { makeServer } from "../server/transport.ts";
import type { Identity } from "../shared/types.ts";

test("room API validates codes, capacity, identity, and JSON bodies", async () => {
  const server = makeServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const api = "http://127.0.0.1:" + address.port + "/api/rooms";
  async function post(
    path: string,
    payload: unknown,
    type = "application/json",
  ) {
    return fetch(api + path, {
      method: "POST",
      headers: { "Content-Type": type },
      body: JSON.stringify(payload),
    });
  }
  try {
    const malformed = await post("", { name: "Holly" }, "text/plain");
    assert.equal(malformed.status, 415);
    assert.deepEqual(await malformed.json(), {
      error: "Use application/json.",
    });
    assert.equal((await post("", { name: "x".repeat(3000) })).status, 413);
    assert.equal((await post("/000000/join", { name: "Holly" })).status, 400);
    const opening = await post("", { name: "Holly" });
    assert.equal(opening.status, 201);
    const identity = (await opening.json()) as Identity;
    const path = "/" + identity.roomCode;
    const unauthenticated = await fetch(api + path + "/state");
    assert.equal(unauthenticated.status, 401);
    for (let i = 0; i < 7; i++)
      assert.equal(
        (await post(path + "/join", { name: "Guest " + i })).status,
        201,
      );
    assert.equal((await post(path + "/join", { name: "Extra" })).status, 409);
    const state = await fetch(api + path + "/state", {
      headers: { Authorization: "Bearer " + identity.reconnectToken },
    });
    assert.equal(state.status, 200);
    const snapshot = await state.json();
    assert.equal(snapshot.room.players.length, 8);
    assert.ok(!JSON.stringify(snapshot).includes(identity.reconnectToken));
  } finally {
    server.close();
    await once(server, "close");
  }
});
