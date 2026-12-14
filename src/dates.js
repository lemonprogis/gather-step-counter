"use strict";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Throws if `timeZone` is not an IANA zone the runtime knows, e.g. "America/Chicago". */
function assertValidTimeZone(timeZone) {
  new Intl.DateTimeFormat("en-US", { timeZone });
}

/**
 * The calendar day of `date` in `timeZone`, as "YYYY-MM-DD".
 * Days are what step counts are grouped by, so "today" rolls over at the
 * team's midnight, not the server's.
 */
function dayKey(date, timeZone) {
  // Assembled from parts rather than relying on a locale's date format: some
  // Node builds (e.g. Alpine's) ship English-only locale data, where locales
  // like en-CA silently fall back to en-US's MM/DD/YYYY.
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The day key `days` days before `key` (pure calendar arithmetic, no DST surprises). */
function shiftDayKey(key, days) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - days * DAY_MS).toISOString().slice(0, 10);
}

/** The `count` day keys ending at `todayKey`, newest first. */
function recentDayKeys(todayKey, count) {
  return Array.from({ length: count }, (_, i) => shiftDayKey(todayKey, i));
}

module.exports = { assertValidTimeZone, dayKey, shiftDayKey, recentDayKeys };
