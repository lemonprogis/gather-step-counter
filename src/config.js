"use strict";

const path = require("node:path");
const { assertValidTimeZone } = require("./dates");

const ROOT = path.join(__dirname, "..");

/**
 * Accepts the space ID in whichever form people paste it and returns the
 * "ID\Name" form the Gather API expects:
 *
 *   https://app.gather.town/app/aBcD1234/My-Office  ->  aBcD1234\My-Office
 *   aBcD1234/My-Office                              ->  aBcD1234\My-Office
 *   aBcD1234\My-Office                              ->  unchanged
 */
function normalizeSpaceId(input) {
  let value = input.trim();

  const urlMatch = value.match(/gather\.town\/app\/([^/?#]+)\/([^/?#]+)/);
  if (urlMatch) {
    value = `${urlMatch[1]}\\${decodeURIComponent(urlMatch[2])}`;
  } else if (!value.includes("\\") && value.includes("/")) {
    const [id, ...rest] = value.split("/");
    value = `${id}\\${rest.join("/")}`;
  }

  if (!/^[^\\]+\\.+$/.test(value)) {
    throw new Error(
      `GATHER_SPACE_ID "${input}" doesn't look like a space ID. ` +
        `Paste your space URL (https://app.gather.town/app/<id>/<name>) or use the form <id>\\<name>.`,
    );
  }
  return value;
}

function intFrom(env, name, fallback, { min = 0 } = {}) {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`${name} must be a whole number of at least ${min} (got "${raw}").`);
  }
  return value;
}

/** Reads and checks settings from environment variables. Throws a readable error on bad input. */
function loadConfig(env = process.env) {
  const missing = ["GATHER_API_KEY", "GATHER_SPACE_ID"].filter((k) => !env[k]);
  if (missing.length > 0) {
    throw new Error(
      `Missing ${missing.join(" and ")}. Set them as environment variables, or copy .env.example to .env and fill it in.`,
    );
  }

  const timeZone = env.TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  try {
    assertValidTimeZone(timeZone);
  } catch {
    throw new Error(`TIMEZONE "${timeZone}" isn't a time zone I recognise. Use an IANA name like America/New_York.`);
  }

  const prefix = env.COMMAND_PREFIX || "!";
  if (/\s/.test(prefix)) throw new Error("COMMAND_PREFIX can't contain spaces.");

  return {
    apiKey: env.GATHER_API_KEY.trim(),
    spaceId: normalizeSpaceId(env.GATHER_SPACE_ID),
    dataFile: path.resolve(ROOT, env.DATA_FILE || "data/steps.json"),
    timeZone,
    prefix,
    maxStepDistance: intFrom(env, "MAX_STEP_DISTANCE", 3, { min: 1 }),
    leaderboardSize: intFrom(env, "LEADERBOARD_SIZE", 5, { min: 1 }),
    leaderboardCooldownMs: intFrom(env, "LEADERBOARD_COOLDOWN_SECONDS", 30) * 1000,
    retainDays: intFrom(env, "RETAIN_DAYS", 31, { min: 7 }),
    saveIntervalMs: intFrom(env, "SAVE_INTERVAL_SECONDS", 30, { min: 1 }) * 1000,
  };
}

module.exports = { loadConfig, normalizeSpaceId };
