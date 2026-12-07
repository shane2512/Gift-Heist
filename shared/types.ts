export type Role = "Gift Thief" | "Secret Santa" | "Chaos Elf" | "Grinch";
export type Phase =
  "lobby" | "role" | "scenario" | "action" | "vote" | "reveal" | "finished";
export type Action =
  { kind: "steal" | "protect"; target: string } | { kind: "chaos" | "pass" };
export interface Gift {
  id: string;
  name: string;
  icon: string;
  description: string;
}
export interface Scenario {
  id: string;
  title: string;
  prompt: string;
  gifts: Gift[];
  voteQuestion: string;
  narrator: string;
  leastLoved: string;
  wildest: string;
}
export type PublicScenario = Pick<
  Scenario,
  "id" | "title" | "prompt" | "gifts" | "voteQuestion"
>;
export interface PublicPlayer {
  id: string;
  name: string;
  connected: boolean;
  score: number;
  host: boolean;
  submitted: boolean;
}
export interface PublicVote {
  playerId: string;
  suspectId: string;
  giftId: string;
}
export interface Reveal {
  giftId: string;
  suspectId: string | null;
  recipientId: string | null;
  narrator: string;
  evidence: string[];
  changes: { playerId: string; points: number; role: Role; action: string }[];
}
export interface Award {
  title: string;
  playerIds: string[];
}
export interface Report {
  winners: string[];
  awards: Award[];
}
export interface PublicRoom {
  code: string;
  demo: boolean;
  game: number;
  phase: Phase;
  phaseStartedAt: number;
  deadline: number | null;
  round: number;
  players: PublicPlayer[];
  scenario: PublicScenario | null;
  votes: PublicVote[];
  reveal: Reveal | null;
  report: Report | null;
  events: string[];
}
export interface PrivateRoom {
  playerId: string;
  role: Role | null;
  objective: string | null;
  objectiveTarget: string | null;
  ownAction: Action | null;
}
export interface Snapshot {
  room: PublicRoom;
  me: PrivateRoom;
  serverTime: number;
}
export interface Identity {
  roomCode: string;
  playerId: string;
  reconnectToken: string;
}
export type Packet =
  | { type: "snapshot"; state: Snapshot }
  | { type: "error"; message: string; status: number };
