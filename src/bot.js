"use strict";

const { StepCounter } = require("./stepCounter");
const { parseCommand, respond } = require("./commands");
const { dayKey } = require("./dates");

const GLOBAL_CHAT = "GLOBAL_CHAT";

/**
 * Connects the step counter, the store and chat commands to a Gather game
 * client. Takes the `game` from outside so tests can pass a fake.
 *
 * @param {{
 *   game: import("@gathertown/gather-game-client").Game,
 *   store: import("./store").StepStore,
 *   config: ReturnType<typeof import("./config").loadConfig>,
 *   now?: () => Date,
 *   log?: Pick<Console, "log" | "warn">,
 * }} deps
 * @returns {() => void} a function that unsubscribes every handler
 */
function startBot({ game, store, config, now = () => new Date(), log = console }) {
  const counter = new StepCounter({ maxStepDistance: config.maxStepDistance });
  const today = () => dayKey(now(), config.timeZone);
  const selfId = () => game.engine?.clientUid;
  let lastGlobalLeaderboardAt = -Infinity;
  let isConnected = false;

  const unsubscribers = [
    game.subscribeToConnection((connected) => {
      // Players may move while we're away, so start every baseline over.
      if (!connected) counter.reset();

      // The client reports the same state more than once; only log changes.
      if (connected === isConnected) return;
      isConnected = connected;
      if (connected) {
        log.log("✅ Bot connected to Gather!");
      } else if (game.intendToBeConnected !== false) {
        log.warn("🔌 Lost the connection to Gather. Reconnecting…");
      }
    }),

    // context.player already holds the player's full, updated position: the
    // event itself only carries the fields that changed.
    game.subscribeToEvent("playerMoves", (_event, context) => {
      const { playerId, player } = context;
      if (!playerId || !player || playerId === selfId()) return;

      const steps = counter.observe(playerId, { map: player.map, x: player.x, y: player.y });
      if (steps > 0) store.addSteps(playerId, player.name, steps, today());
    }),

    game.subscribeToEvent("playerSetsName", ({ playerSetsName }, { playerId }) => {
      if (playerId) store.rename(playerId, playerSetsName.name);
    }),

    game.subscribeToEvent("playerExits", (_event, { playerId }) => {
      if (playerId) counter.forget(playerId);
    }),

    game.subscribeToEvent("playerChats", ({ playerChats: chat }, context) => {
      if (!chat.senderId || chat.senderId === selfId()) return;

      const command = parseCommand(chat.contents, config.prefix);
      if (!command) return;

      const answer = respond(command, {
        senderId: chat.senderId,
        senderName: chat.senderName || context.player?.name,
        store,
        todayKey: today(),
        prefix: config.prefix,
        leaderboardSize: config.leaderboardSize,
      });

      const mapId = context.player?.map ?? "";
      const sendPrivately = () => game.chat(chat.senderId, [], mapId, { contents: answer.text });

      if (answer.reply === "sender" || chat.recipient !== GLOBAL_CHAT) {
        // Replies to local chat and direct messages go privately to whoever asked.
        sendPrivately();
        return;
      }

      // A leaderboard asked for in global chat goes to everyone, unless one
      // was posted moments ago: then only the asker gets it, to avoid spam.
      const nowMs = now().getTime();
      if (answer.isLeaderboard && nowMs - lastGlobalLeaderboardAt < config.leaderboardCooldownMs) {
        sendPrivately();
        return;
      }
      lastGlobalLeaderboardAt = nowMs;
      game.chat(GLOBAL_CHAT, [], mapId, { contents: answer.text });
    }),
  ];

  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}

module.exports = { startBot, GLOBAL_CHAT };
