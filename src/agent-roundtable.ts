import type { AgentCase, AgentLine, AgentMatchView } from "../shared/agents.ts";
import { avatar, giftSprite } from "./workshop.ts";

export type ReplayMoment = "opening" | "reply" | "reveal";

const idle = {
  lobby: "Waiting",
  opening: "Preparing a statement",
  reply: "Preparing a reply",
  action: "Choosing a move",
  vote: "Choosing a ballot",
  reveal: "",
  finished: "",
};

export function roundtable(
  match: AgentMatchView,
  record: AgentCase | undefined,
  moment: ReplayMoment,
  escape: (value: string) => string,
) {
  const scenario = record?.scenario ?? match.scenario;
  const reveal = record && moment === "reveal" ? record.reveal : undefined;
  const lines: AgentLine[] = record
    ? record.dialogue.filter(
        ({ phase }) => moment === "reveal" || phase === moment,
      )
    : match.dialogue;
  const seats = Array.from({ length: 3 }, (_, index) => {
    const player = match.players[index];
    const latest = lines.findLastIndex((line) => line.playerId === player?.id);
    const line = lines[latest];
    const change = reveal?.changes.find(
      ({ playerId }) => playerId === player?.id,
    );
    const ballot = record?.votes.find(
      ({ playerId }) => playerId === player?.id,
    );
    const gift = scenario?.gifts.find(({ id }) => id === ballot?.giftId);
    const score = record
      ? match.replay
          .filter(
            ({ round }) =>
              round < record.round || (reveal && round === record.round),
          )
          .reduce(
            (total, previous) =>
              total +
              (previous.reveal.changes.find(
                ({ playerId }) => playerId === player?.id,
              )?.points ?? 0),
            0,
          )
      : player?.score;
    const sealed = player && !record && match.submitted.includes(player.id);
    const message = change?.action ?? line?.text;
    const status = sealed
      ? match.phase === "vote"
        ? "Ballot sealed"
        : match.phase === "action"
          ? "Move sealed"
          : "Statement ready"
      : record
        ? (change?.role ?? (line ? "" : "No statement"))
        : idle[match.phase];
    const name = player?.name ?? "Open seat";
    return `<li class="heist-seat ${player ? "" : "heist-seat-open"}" data-seat="${index}" ${line ? `style="--speaking-order:${latest % 3}"` : ""}>
      <div class="heist-bubble-slot">${
        message
          ? `<details class="heist-bubble" name="heist-bubbles">
        <summary><span class="heist-bubble-preview">${escape(message)}</span><span class="heist-bubble-more" aria-hidden="true">+</span></summary>
        <div class="heist-speech-full"><b>${escape(name)}${change ? ` · ${escape(change.role)}` : line?.phase === "opening" ? " · Opening statement" : " · Reply"}</b><p>${escape(message)}</p>
        ${change && gift ? `<p>Voted for ${escape(gift.name)}.</p>` : ""}</div>
      </details>`
          : ""
      }</div>
      <div class="heist-avatar ${line && !reveal ? "heist-avatar-speaking" : ""}">
        <span class="heist-chair" aria-hidden="true"></span>${avatar(index)}
        ${sealed ? '<span class="heist-seal" aria-hidden="true">✓</span>' : ""}
      </div>
      <div class="heist-name"><b>${escape(name)}</b>${player ? `<span>${score} pts</span>` : ""}</div>
      <div class="heist-seat-status">${player ? escape(status) : "Empty"}${change ? ` · +${change.points}` : ""}</div>
    </li>`;
  });
  const gifts = scenario?.gifts ?? [];
  return `<div class="heist-stage" data-moment="${reveal ? "reveal" : "play"}">
    <div class="heist-window" aria-hidden="true"></div><div class="heist-lights" aria-hidden="true"></div>
    <ol class="heist-seats" aria-label="Seats at the gift table">${seats.join("")}</ol>
    <div class="heist-table">
      <div class="heist-table-top">${
        gifts.length
          ? `<ul class="heist-presents" aria-label="Gifts on the table">
        ${gifts
          .map(
            (
              gift,
              index,
            ) => `<li class="${gift.id === reveal?.giftId ? "heist-present-won" : ""}">
          ${giftSprite(index)}<span>${escape(gift.name)}</span>${gift.id === reveal?.giftId ? "<small>Picked</small>" : ""}
        </li>`,
          )
          .join("")}
      </ul>`
          : `<div class="heist-empty-gift">${giftSprite(2)}</div>`
      }</div>
    </div>
  </div>`;
}
