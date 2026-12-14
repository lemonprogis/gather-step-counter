"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");
const { parseCommand, respond } = require("../src/commands");
const { StepStore } = require("../src/store");

test("parses commands case-insensitively and ignores other chat", () => {
  assert.deepEqual(parseCommand("  !STEPS ", "!"), { name: "steps" });
  assert.deepEqual(parseCommand("!steps help", "!"), { name: "help" });
  assert.deepEqual(parseCommand("!leaderboard", "!"), { name: "leaderboard", period: "today" });
  assert.deepEqual(parseCommand("!lb Week", "!"), { name: "leaderboard", period: "week" });
  assert.deepEqual(parseCommand("!leaderboard all-time", "!"), { name: "leaderboard", period: "all" });
  assert.deepEqual(parseCommand("!lb yesterday", "!"), { name: "unknown-period", arg: "yesterday" });
  assert.equal(parseCommand("hello !steps", "!"), null);
  assert.equal(parseCommand("!stepsss", "!"), null);
  assert.equal(parseCommand("!other", "!"), null);
  assert.equal(parseCommand(undefined, "!"), null);
  assert.deepEqual(parseCommand("/steps", "/"), { name: "steps" });
});

const setup = () => {
  const store = new StepStore({ file: path.join(os.tmpdir(), "unused.json"), retainDays: 31 });
  store.addSteps("a", "Ada", 1200, "2026-12-14");
  store.addSteps("a", "Ada", 300, "2026-12-10");
  store.addSteps("b", "Bea", 1500, "2026-12-14");
  return { store, todayKey: "2026-12-14", prefix: "!", leaderboardSize: 5 };
};

test("!steps replies privately with today, week, all-time and rank", () => {
  const r = respond({ name: "steps" }, { ...setup(), senderId: "a", senderName: "Ada" });
  assert.equal(r.reply, "sender");
  assert.equal(r.text, "👟 Ada: 1,200 steps today · 1,500 this week · 1,500 all time. You're #2 today.");
});

test("!steps for someone who hasn't walked", () => {
  const r = respond({ name: "steps" }, { ...setup(), senderId: "z", senderName: "Zed" });
  assert.match(r.text, /Zed, you haven't walked/);
});

test("!leaderboard replies to the same chat with medals", () => {
  const r = respond({ name: "leaderboard", period: "today" }, { ...setup(), senderId: "a" });
  assert.equal(r.reply, "same");
  assert.equal(r.isLeaderboard, true);
  assert.equal(r.text, "🏆 Top walkers, today:\n🥇 Bea: 1,500\n🥈 Ada: 1,200");
});

test("!leaderboard respects the size limit and handles empty periods", () => {
  const ctx = { ...setup(), leaderboardSize: 1, senderId: "a" };
  assert.equal(respond({ name: "leaderboard", period: "today" }, ctx).text, "🏆 Top walkers, today:\n🥇 Bea: 1,500");
  const empty = respond({ name: "leaderboard", period: "today" }, { ...ctx, todayKey: "2027-01-01" });
  assert.match(empty.text, /Nobody has walked any steps today/);
});

test("unknown period explains the options", () => {
  const r = respond({ name: "unknown-period", arg: "yesterday" }, { ...setup(), senderId: "a" });
  assert.equal(r.reply, "sender");
  assert.match(r.text, /today, week, all/);
});
