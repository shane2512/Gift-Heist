import type { Identity, Packet, Snapshot } from "../shared/types.ts";

export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  payload: Record<string, unknown>,
  identity?: Identity,
): Promise<T> {
  const response = await fetch("/api/rooms" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(identity
        ? { Authorization: "Bearer " + identity.reconnectToken }
        : {}),
    },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body)
    throw new RequestError(
      response.status,
      body?.error ?? "Can't reach the heist server. Try again.",
    );
  return body as T;
}

export function liveRoom(
  identity: Identity,
  update: (state: Snapshot) => void,
  status: (state: "connecting" | "live" | "retrying") => void,
  fatal: (message: string) => void,
) {
  let socket: WebSocket | undefined;
  let retry: ReturnType<typeof setTimeout>;
  let stopped = false;
  let delay = 500;
  function open() {
    const url = new URL(
      "/api/rooms/" + identity.roomCode + "/stream",
      location.origin,
    );
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    socket = new WebSocket(url);
    const current = socket;
    const connectionTimeout = setTimeout(() => current.close(), 8500);
    current.addEventListener("open", () =>
      current.send(JSON.stringify({ token: identity.reconnectToken })),
    );
    current.addEventListener("message", (event) => {
      if (stopped) return;
      const packet = JSON.parse(event.data) as Packet;
      if (packet.type === "error") {
        stopped = true;
        current.close();
        fatal(packet.message);
        return;
      }
      clearTimeout(connectionTimeout);
      delay = 500;
      update(packet.state);
      status("live");
    });
    current.addEventListener("close", () => {
      clearTimeout(connectionTimeout);
      if (stopped) return;
      status("retrying");
      retry = setTimeout(open, delay);
      delay = Math.min(delay * 2, 5000);
    });
  }
  status("connecting");
  open();
  return () => {
    stopped = true;
    clearTimeout(retry);
    socket?.close();
  };
}

const prefix = "gift-heist:";
export function saveIdentity(identity: Identity) {
  const key = prefix + identity.playerId;
  localStorage.setItem(key, JSON.stringify(identity));
  sessionStorage.setItem(prefix + identity.roomCode, key);
}
export function loadIdentity(code: string): Identity | null {
  const key = sessionStorage.getItem(prefix + code);
  if (!key) return null;
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as Identity | null;
  } catch {
    return null;
  }
}
export function dropIdentity(code: string) {
  const key = sessionStorage.getItem(prefix + code);
  if (key) localStorage.removeItem(key);
  sessionStorage.removeItem(prefix + code);
}
