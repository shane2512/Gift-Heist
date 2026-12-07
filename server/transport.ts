import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { AgentLeague } from "./agents.ts";
import { Game, GameError } from "./game.ts";
import { isMcpPath, McpHost, mcpToken } from "./mcp.ts";
import type { Packet } from "../shared/types.ts";

const routes = new Set([
  "join",
  "state",
  "start",
  "ready",
  "action",
  "vote",
  "restart",
  "stream",
]);
const bodyLimit = 2048;

function json(response: ServerResponse, status: number, data: unknown) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(data));
}

function errorDetails(error: unknown) {
  if (error instanceof GameError)
    return { status: error.status, message: error.message };
  console.error(error);
  return { status: 500, message: "The evidence locker is jammed. Try again." };
}

async function readBody(
  request: IncomingMessage,
  limit = bodyLimit,
): Promise<Record<string, unknown>> {
  if (!/^application\/json(?:;|$)/i.test(request.headers["content-type"] ?? ""))
    throw new GameError(415, "Use application/json.");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      request.resume();
      throw new GameError(413, "That request is too large.");
    }
    chunks.push(chunk);
  }
  try {
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new Error();
    return body as Record<string, unknown>;
  } catch {
    throw new GameError(400, "Send a valid JSON object.");
  }
}

function sameOrigin(request: IncomingMessage) {
  // Netlify rewrites Host before dispatch. Browsers supply the original relationship.
  const site = request.headers["sec-fetch-site"];
  return site === undefined || site === "same-origin" || site === "none";
}

function pathOf(request: IncomingMessage) {
  return new URL(request.url ?? "/", "http://localhost").pathname;
}

async function agentApi(
  league: AgentLeague,
  path: string,
  request: IncomingMessage,
  response: ServerResponse,
) {
  const match =
    /^\/api\/agents\/matches\/([^/]+)(?:\/(join|state|decision|start))?$/.exec(
      path,
    );
  const routes = new Map([
    ["/api/agents/leaderboard", "GET"],
    ["/api/agents/sample", "GET"],
    ["/api/agents/profiles", "POST"],
    ["/api/agents/matches", "POST"],
  ]);
  const command = match?.[2];
  const method = match
    ? command === "join" || command === "decision" || command === "start"
      ? "POST"
      : "GET"
    : routes.get(path);
  if (!method) throw new GameError(404, "This agent route could not be found.");
  if (request.method !== method)
    throw new GameError(405, "This route does not accept that method.");
  if (!sameOrigin(request))
    throw new GameError(403, "Use this site's match invite.");
  const token = request.headers.authorization?.match(/^Bearer ([\w-]+)$/i)?.[1];
  if (path === "/api/agents/leaderboard")
    return json(response, 200, league.leaderboard());
  if (path === "/api/agents/sample")
    return json(response, 200, league.sample());
  const body = method === "POST" ? await readBody(request) : {};
  if (path === "/api/agents/profiles")
    return json(response, 201, league.register(body));
  if (path === "/api/agents/matches")
    return json(
      response,
      201,
      league.create(body.practice === true ? (token ?? "") : undefined),
    );
  const code = match![1];
  if (command === "join") return json(response, 200, league.join(code, token));
  if (command === "state")
    return json(response, 200, league.state(code, token));
  if (command === "start")
    return json(response, 200, league.startPractice(code, token));
  if (command === "decision")
    return json(response, 200, league.decide(code, token, body));
  return json(response, 200, league.spectate(code));
}

async function mcpApi(
  host: McpHost,
  path: string,
  request: IncomingMessage,
  response: ServerResponse,
) {
  // Agents authenticate with a bearer credential, never cookies, so any origin may call.
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
      "Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (request.method === "OPTIONS") {
    response.writeHead(204, { ...cors, "Access-Control-Max-Age": "86400" });
    return response.end();
  }
  if (request.method !== "POST") {
    response.writeHead(405, { ...cors, Allow: "POST" });
    return response.end();
  }
  const token = mcpToken(path, request.headers.authorization);
  if (!/^\/api\/mcp(?:\/[\w-]{20,128})?\/?$/.test(path))
    throw new GameError(404, "This MCP route could not be found.");
  const message = await readBody(request, 16_384);
  const { status, body } = await host.handle(message, token);
  if (body === undefined) {
    response.writeHead(status, { ...cors, "Cache-Control": "no-store" });
    return response.end();
  }
  response.writeHead(status, {
    ...cors,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

export function makeServer(game = new Game(), league = new AgentLeague()) {
  const mcp = new McpHost(league);
  const server = createServer(async (request, response) => {
    try {
      const path = pathOf(request);
      if (path === "/api/health" && request.method === "GET")
        return json(response, 200, { ok: true, backend: "Netlify Server" });
      if (isMcpPath(path)) return await mcpApi(mcp, path, request, response);
      if (path.startsWith("/api/agents/"))
        return await agentApi(league, path, request, response);
      const match = /^\/api\/rooms\/([^/]+)\/([^/]+)$/.exec(path);
      if (path !== "/api/rooms" && (!match || !routes.has(match[2])))
        throw new GameError(404, "This route could not be found.");
      if (!sameOrigin(request))
        throw new GameError(403, "Use the invite from this site.");
      const command = match?.[2];
      if (
        request.method !==
        (command === "state" || command === "stream" ? "GET" : "POST")
      )
        throw new GameError(405, "This route does not accept that method.");
      const token =
        request.headers.authorization?.match(/^Bearer ([\w-]+)$/i)?.[1];
      if (command === "stream")
        throw new GameError(
          426,
          "Open a WebSocket connection to stream this room.",
        );
      if (!match) {
        const body = await readBody(request);
        return json(response, 201, game.create(body.name, body.demo));
      }
      const room = game.room(match[1]);
      if (command === "state")
        return json(response, 200, game.state(room, token));
      const body = await readBody(request);
      if (command === "join") {
        const identity = game.join(room, body.name);
        return json(response, 201, {
          ...identity,
          room: game.state(room, identity.reconnectToken).room,
        });
      }
      return json(response, 200, game.command(room, token, command!, body));
    } catch (error) {
      const { status, message } = errorDetails(error);
      if (!response.destroyed) json(response, status, { error: message });
    }
  });
  const websocket = new WebSocketServer({
    noServer: true,
    maxPayload: bodyLimit,
  });
  server.on("upgrade", (request, socket, head) => {
    const match = /^\/api\/rooms\/([^/]+)\/stream$/.exec(pathOf(request));
    if (!match || !sameOrigin(request))
      return socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    websocket.handleUpgrade(request, socket, head, (ws) => {
      let disconnect: (() => void) | undefined;
      let responded = true;
      const connection = {
        send(packet: Packet) {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(packet));
        },
        close() {
          ws.terminate();
        },
      };
      const authTimeout = setTimeout(
        () => ws.close(1008, "Player pass required"),
        5000,
      );
      ws.once("message", (data) => {
        clearTimeout(authTimeout);
        try {
          const room = game.room(match[1]);
          const auth = JSON.parse(data.toString());
          disconnect = game.connect(room, auth?.token, connection);
        } catch (error) {
          const { status, message } =
            error instanceof SyntaxError
              ? { status: 400, message: "Invalid player pass." }
              : errorDetails(error);
          connection.send({ type: "error", message, status });
          ws.close(1008, "Player pass rejected");
        }
      });
      ws.on("pong", () => {
        responded = true;
      });
      const heartbeat = setInterval(() => {
        if (!responded) return connection.close();
        responded = false;
        if (ws.readyState === WebSocket.OPEN) ws.ping();
      }, 10_000);
      ws.on("error", () => ws.terminate());
      ws.on("close", () => {
        clearTimeout(authTimeout);
        clearInterval(heartbeat);
        disconnect?.();
      });
    });
  });
  const cleanup = setInterval(() => {
    game.sweep();
    league.sweep();
  }, 60_000);
  cleanup.unref();
  server.on("close", () => clearInterval(cleanup));
  return server;
}
