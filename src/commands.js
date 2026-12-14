"use strict";

const { PERIODS } = require("./store");

const PERIOD_ALIASES = {
  today: "today",
  day: "today",
  daily: "today",
  week: "week",
  weekly: "week",
  all: "all",
  alltime: "all",
  "all-time": "all",
  ever: "all",
};

const PERIOD_LABELS = {
  today: "today",
  week: "the last 7 days",
  all: "all time",
};

const MEDALS = ["🥇", "🥈", "🥉"];

const fmt = (n) => n.toLocaleString("en-US");

/**
 * Parses a chat message into a command, or returns null if it is not one.
 *
 * @returns {{ name: "steps" | "help" | "leaderboard", period?: string } | { name: "unknown-period", arg: string } | null}
 */
function parseCommand(text, prefix) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed.startsWith(prefix)) return null;

  const [word, arg = ""] = trimmed.slice(prefix.length).toLowerCase().split(/\s+/);

  if (word === "steps") {
    return arg === "help" ? { name: "help" } : { name: "steps" };
  }
  if (word === "leaderboard" || word === "lb") {
    if (!arg) return { name: "leaderboard", period: "today" };
    const period = PERIOD_ALIASES[arg];
    return period ? { name: "leaderboard", period } : { name: "unknown-period", arg };
  }
  return null;
}

function helpText(prefix) {
  return [
    "👟 Gather Steps: every tile you walk counts as a step.",
    `${prefix}steps: your steps today, this week and all time (sent privately)`,
    `${prefix}leaderboard [today|week|all]: top walkers (${prefix}lb works too)`,
  ].join("\n");
}

function statsText(store, playerId, fallbackName, todayKey) {
  const name = store.players[playerId]?.name || fallbackName || "You";
  const today = store.stepsFor(playerId, "today", todayKey);
  if (store.stepsFor(playerId, "all", todayKey) === 0) {
    return `👟 ${name}, you haven't walked any Gather steps yet. Go for a stroll!`;
  }

  const week = store.stepsFor(playerId, "week", todayKey);
  const all = store.stepsFor(playerId, "all", todayKey);
  const rank = store.ranking("today", todayKey).findIndex((e) => e.playerId === playerId) + 1;
  const rankText = rank > 0 ? ` You're #${rank} today.` : "";

  return `👟 ${name}: ${fmt(today)} steps today · ${fmt(week)} this week · ${fmt(all)} all time.${rankText}`;
}

function leaderboardText(store, period, todayKey, size) {
  const top = store.ranking(period, todayKey).slice(0, size);
  if (top.length === 0) {
    return `🏆 Nobody has walked any steps ${period === "all" ? "yet" : PERIOD_LABELS[period]}. Get moving! 👟`;
  }
  const lines = top.map((e, i) => `${MEDALS[i] ?? `${i + 1}.`} ${e.name}: ${fmt(e.steps)}`);
  return `🏆 Top walkers, ${PERIOD_LABELS[period]}:\n${lines.join("\n")}`;
}

/**
 * Works out the bot's reply to a parsed command.
 *
 * `reply` says where the answer goes: "sender" is a private message to the
 * person who asked, "same" is back to the chat it was asked in.
 *
 * @returns {{ reply: "sender" | "same", text: string, isLeaderboard?: boolean }}
 */
function respond(command, { senderId, senderName, store, todayKey, prefix, leaderboardSize }) {
  switch (command.name) {
    case "help":
      return { reply: "sender", text: helpText(prefix) };
    case "steps":
      return { reply: "sender", text: statsText(store, senderId, senderName, todayKey) };
    case "leaderboard":
      return {
        reply: "same",
        isLeaderboard: true,
        text: leaderboardText(store, command.period, todayKey, leaderboardSize),
      };
    case "unknown-period":
      return {
        reply: "sender",
        text: `🤔 "${command.arg}" isn't a period I know. Try ${prefix}leaderboard ${PERIODS.join(", ")}.`,
      };
    default:
      throw new Error(`Unhandled command: ${command.name}`);
  }
}

module.exports = { parseCommand, respond, helpText };
