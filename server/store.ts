import type {
  Action,
  Packet,
  Phase,
  PublicVote,
  Report,
  Reveal,
  Role,
  Scenario,
} from "../shared/types.ts";
import type { Assignment } from "../shared/round.ts";

export interface Connection {
  send(packet: Packet): void;
  close(): void;
}
export interface Player {
  id: string;
  token: string;
  name: string;
  connections: Set<Connection>;
  disconnectedAt: number;
  role: Role | null;
  assignment: Assignment | null;
  action: Action | null;
  vote: PublicVote | null;
  ready: boolean;
  score: number;
  suspicions: number;
  chaos: number;
}
export interface Room {
  code: string;
  demo: boolean;
  seed: number;
  game: number;
  host: string;
  players: Map<string, Player>;
  phase: Phase;
  phaseStartedAt: number;
  deadline: number | null;
  round: number;
  cases: Scenario[];
  reveal: Reveal | null;
  report: Report | null;
  events: string[];
  lastActive: number;
  timer?: ReturnType<typeof setTimeout>;
  hostTimer?: ReturnType<typeof setTimeout>;
}
export interface RoomStore {
  get(code: string): Room | undefined;
  set(room: Room): void;
  delete(code: string): void;
  all(): Iterable<Room>;
}
export function memoryStore(): RoomStore {
  const rooms = new Map<string, Room>();
  return {
    get: (code) => rooms.get(code),
    set: (room) => {
      rooms.set(room.code, room);
    },
    delete: (code) => {
      rooms.delete(code);
    },
    all: () => rooms.values(),
  };
}
