"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { Game } = require("@gathertown/gather-game-client");
const { loadConfig } = require("./config");
const { StepStore } = require("./store");
const { startBot } = require("./bot");
const { dayKey } = require("./dates");

// Settings come from the environment. A .env file in the project root is read
// too, if there is one; real environment variables win over it.
const envFile = path.join(__dirname, "..", ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(1);
}

const store = new StepStore({ file: config.dataFile, retainDays: config.retainDays });
store.load();
const save = () => store.save(dayKey(new Date(), config.timeZone));

const game = new Game(config.spaceId, () => Promise.resolve({ apiKey: config.apiKey }));
startBot({ game, store, config });

console.log(`👟 Gather Steps Bot starting for space ${config.spaceId}`);
console.log(`   Saving to ${config.dataFile} · day rolls over at midnight ${config.timeZone}`);
game.connect();

// The client retries forever, so point at the usual culprits if it never gets in.
let everConnected = false;
game.subscribeToConnection((connected) => (everConnected ||= connected));
const connectHintTimer = setTimeout(() => {
  if (!everConnected) {
    console.warn(
      "⚠️  Still not connected after 30s. Check that GATHER_SPACE_ID matches your space URL " +
        "and that GATHER_API_KEY belongs to someone who can enter the space.",
    );
  }
}, 30_000);
connectHintTimer.unref();

const saveTimer = setInterval(() => {
  try {
    save();
  } catch (err) {
    console.error(`⚠️  Could not save steps: ${err.message}`);
  }
}, config.saveIntervalMs);

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal} received: saving and disconnecting…`);
  clearInterval(saveTimer);
  try {
    save();
  } catch (err) {
    console.error(`⚠️  Could not save steps: ${err.message}`);
  }
  await Promise.race([game.disconnect(), new Promise((r) => setTimeout(r, 3000))]);
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
