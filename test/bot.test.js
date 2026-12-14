"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");
const { startBot } = require("../src/bot");
const { StepStore } = require("../src/store");
const { loadConfig } = require("../src/config");

/** Just enough of the Gather Game client for the bot to talk to. */
function fakeGame() {
  const handlers = {};
  const connection = [];
  return {
    engine: { clientUid: "bot" },
    sent: [],
    subscribeToEvent(name, handler) {
      (handlers[name] ??= []).push(handler);
      return () => (handlers[name] = handlers[name].filter((h) => h !== handler));
    },
    subscribeToConnection(cb) {
      connection.push(cb);
      return () => {};
    },
    chat(recipient, _local, mapId, { contents }) {
      this.sent.push({ recipient, mapId, contents });
    },
    emit(name, payload, context = {}) {
      for (const h of handlers[name] ?? []) h({ $case: name, [name]: payload }, { spaceId: "s", ...context });
    },
    setConnected(connected) {
      connection.forEach((cb) => cb(connected));
    },
  };
}

function setup() {
  let clock = new Date("2026-12-14T15:00:00Z");
  const game = fakeGame();
  const store = new StepStore({ file: path.join(os.tmpdir(), "unused.json"), retainDays: 31 });
  const config = loadConfig({ GATHER_API_KEY: "k", GATHER_SPACE_ID: "a\\b", TIMEZONE: "UTC" });
  const quiet = { log() {}, warn() {} };
  startBot({ game, store, config, now: () => clock, log: quiet });

  const move = (playerId, x, y, map = "office", name = "Ada") =>
    game.emit("playerMoves", { encId: 1 }, { playerId, player: { name, map, x, y } });
  const say = (senderId, contents, recipient = "GLOBAL_CHAT") =>
    game.emit("playerChats", { senderId, senderName: "Ada", recipient, contents }, { player: { map: "office" } });
  const advance = (ms) => (clock = new Date(clock.getTime() + ms));
  return { game, store, move, say, advance };
}

test("counts walking from the full player position in the context", () => {
  const { store, move } = setup();
  move("a", 1, 1);
  move("a", 2, 1);
  move("a", 2, 2);
  move("a", 30, 30); // teleport
  move("a", 30, 31);
  assert.equal(store.stepsFor("a", "today", "2026-12-14"), 3);
  assert.equal(store.players.a.name, "Ada");
});

test("never counts the bot's own movement", () => {
  const { store, move } = setup();
  move("bot", 1, 1);
  move("bot", 2, 1);
  assert.equal(store.players.bot, undefined);
});

test("a disconnect resets baselines so moves made while away don't count", () => {
  const { game, store, move } = setup();
  move("a", 1, 1);
  game.setConnected(false);
  move("a", 2, 1);
  assert.equal(store.stepsFor("a", "all", "2026-12-14"), 0);
});

test("a player leaving resets their baseline", () => {
  const { game, store, move } = setup();
  move("a", 1, 1);
  game.emit("playerExits", { encId: 1 }, { playerId: "a" });
  move("a", 2, 1);
  assert.equal(store.stepsFor("a", "all", "2026-12-14"), 0);
});

test("name changes update the stored name", () => {
  const { game, store, move } = setup();
  move("a", 1, 1);
  move("a", 2, 1);
  game.emit("playerSetsName", { encId: 1, name: "Ada Lovelace" }, { playerId: "a" });
  assert.equal(store.players.a.name, "Ada Lovelace");
});

test("!steps is answered privately, even when asked in global chat", () => {
  const { game, move, say } = setup();
  move("a", 1, 1);
  move("a", 2, 1);
  say("a", "!steps");
  assert.equal(game.sent.length, 1);
  assert.equal(game.sent[0].recipient, "a");
  assert.match(game.sent[0].contents, /1 steps today/);
});

test("!leaderboard in global chat goes to global chat, with a cooldown", () => {
  const { game, move, say, advance } = setup();
  move("a", 1, 1);
  move("a", 2, 1);
  say("a", "!leaderboard");
  say("b", "!lb");
  advance(31_000);
  say("b", "!lb");
  assert.deepEqual(game.sent.map((m) => m.recipient), ["GLOBAL_CHAT", "b", "GLOBAL_CHAT"]);
  assert.match(game.sent[0].contents, /🥇 Ada: 1/);
});

test("!leaderboard asked anywhere but global chat is answered privately", () => {
  const { game, say } = setup();
  say("a", "!leaderboard", "LOCAL_CHAT");
  say("a", "!leaderboard", "bot");
  assert.deepEqual(game.sent.map((m) => m.recipient), ["a", "a"]);
});

test("ignores ordinary chat and the bot's own messages", () => {
  const { game, say } = setup();
  say("a", "good morning!");
  say("bot", "!steps");
  assert.equal(game.sent.length, 0);
});
