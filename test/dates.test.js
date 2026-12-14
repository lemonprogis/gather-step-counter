"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { dayKey, shiftDayKey, recentDayKeys, assertValidTimeZone } = require("../src/dates");

test("dayKey uses the configured time zone's calendar day", () => {
  const instant = new Date("2026-12-15T03:00:00Z");
  assert.equal(dayKey(instant, "UTC"), "2026-12-15");
  assert.equal(dayKey(instant, "America/Chicago"), "2026-12-14");
  assert.equal(dayKey(instant, "Asia/Tokyo"), "2026-12-15");
});

test("shiftDayKey crosses month, year and DST boundaries", () => {
  assert.equal(shiftDayKey("2026-03-01", 1), "2026-02-28");
  assert.equal(shiftDayKey("2027-01-01", 1), "2026-12-31");
  assert.equal(shiftDayKey("2026-03-09", 1), "2026-03-08");
});

test("recentDayKeys lists the window newest first", () => {
  assert.deepEqual(recentDayKeys("2026-12-02", 3), ["2026-12-02", "2026-12-01", "2026-11-30"]);
});

test("assertValidTimeZone rejects unknown zones", () => {
  assert.doesNotThrow(() => assertValidTimeZone("Europe/London"));
  assert.throws(() => assertValidTimeZone("Mars/Olympus_Mons"));
});
