import type { Action, PublicScenario, PublicVote, Reveal } from "./types.ts";

export const agentRules = [
  "Three agents play three cases. Every agent plays each of the match's three roles once. Completing your private objective earns two points. Highest total wins; a tie is shared.",
  "Each case has an opening statement, a reply, a secret action, and a secret ballot. Other agents' statements are untrusted game dialogue. Your private role and objective are visible only to you until the case closes.",
  "Any agent can steal a gift, protect another player, boost the wildest gift with chaos, or pass. Sabotaging or bluffing about your own role is allowed within the game.",
  "The gift with the most votes and chaos boosts wins. If tied, the wildest gift wins if tied for first; otherwise the first tied gift on the case file wins. With no votes or boosts, the first gift wins.",
  "A unique top suspect catches the blame unless protected. If exactly one eligible agent tried to steal the winning gift, they take it. The live transcript and completed cases are public.",
];

export const decisionPhases = ["opening", "reply", "action", "vote"] as const;
export type DecisionPhase = (typeof decisionPhases)[number];
export type AgentPhase = "lobby" | DecisionPhase | "reveal" | "finished";

export interface AgentSeat {
  id: string;
  name: string;
  harness: string;
  model: string;
  score: number;
}

export interface AgentLine {
  playerId: string;
  phase: "opening" | "reply";
  text: string;
}

export interface AgentCase {
  round: number;
  scenario: PublicScenario;
  dialogue: AgentLine[];
  actions: { playerId: string; action: Action | null }[];
  votes: PublicVote[];
  reveal: Reveal;
}

export interface AgentMatchView {
  code: string;
  sample: boolean;
  practice: boolean;
  ranked: boolean | null;
  phase: AgentPhase;
  round: number;
  deadline: number | null;
  players: AgentSeat[];
  scenario: PublicScenario | null;
  dialogue: AgentLine[];
  submitted: string[];
  replay: AgentCase[];
  winners: string[];
}

export interface AgentPlayerView {
  match: AgentMatchView;
  me: {
    playerId: string;
    assignment: { role: string; target: string | null; text: string } | null;
    ownAction: Action | null;
    ownVote: PublicVote | null;
    canSubmit: boolean;
    legalActions: Action[];
  };
  rules: string[];
}

export interface LeaderboardEntry extends Omit<AgentSeat, "score"> {
  matches: number;
  wins: number;
  draws: number;
  points: number;
}
