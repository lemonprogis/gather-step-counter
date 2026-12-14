"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadConfig, normalizeSpaceId } = require("../src/config");

test("normalizeSpaceId accepts URLs, slashes and backslashes", () => {
  assert.equal(normalizeSpaceId("https://app.gather.town/app/aBc123/My-Office"), "aBc123\\My-Office");
  assert.equal(normalizeSpaceId("https://app.gather.town/app/aBc123/My%20Office?spawn=1"), "aBc123\\My Office");
  assert.equal(normalizeSpaceId("aBc123/My-Office"), "aBc123\\My-Office");
  assert.equal(normalizeSpaceId("aBc123\\My-Office"), "aBc123\\My-Office");
  assert.throws(() => normalizeSpaceId("just-a-name"), /doesn't look like a space ID/);
});

const base = { GATHER_API_KEY: "key", GATHER_SPACE_ID: "aBc123\\Office", TIMEZONE: "UTC" };

test("loadConfig fills in defaults", () => {
  const c = loadConfig(base);
  assert.equal(c.spaceId, "aBc123\\Office");
  assert.equal(c.prefix, "!");
  assert.equal(c.maxStepDistance, 3);
  assert.equal(c.leaderboardSize, 5);
  assert.equal(c.leaderboardCooldownMs, 30000);
  assert.match(c.dataFile, /data[\\/]steps\.json$/);
});

test("loadConfig reports what is missing or wrong", () => {
  assert.throws(() => loadConfig({}), /Missing GATHER_API_KEY and GATHER_SPACE_ID/);
  assert.throws(() => loadConfig({ ...base, TIMEZONE: "Nowhere/Land" }), /TIMEZONE/);
  assert.throws(() => loadConfig({ ...base, MAX_STEP_DISTANCE: "0" }), /MAX_STEP_DISTANCE/);
  assert.throws(() => loadConfig({ ...base, LEADERBOARD_SIZE: "five" }), /LEADERBOARD_SIZE/);
  assert.throws(() => loadConfig({ ...base, COMMAND_PREFIX: "hey bot" }), /COMMAND_PREFIX/);
});
