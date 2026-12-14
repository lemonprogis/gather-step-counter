"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { recentDayKeys, shiftDayKey } = require("./dates");

const FORMAT_VERSION = 1;

/** The leaderboard periods players can ask for. */
const PERIODS = /** @type {const} */ (["today", "week", "all"]);

/**
 * Step totals per player, saved as JSON.
 *
 * File shape:
 *   {
 *     "version": 1,
 *     "players": {
 *       "<gather player id>": {
 *         "name": "Ada",
 *         "total": 4521,                      // all-time
 *         "days": { "2026-12-14": 812, ... }  // per calendar day, pruned after retainDays
 *       }
 *     }
 *   }
 */
class StepStore {
  /** @param {{ file: string, retainDays: number }} options */
  constructor({ file, retainDays }) {
    this.file = file;
    this.retainDays = retainDays;
    this.players = {};
    this.dirty = false;
  }

  /** Reads the data file if there is one. A corrupt file is kept aside, not overwritten. */
  load() {
    let raw;
    try {
      raw = fs.readFileSync(this.file, "utf8");
    } catch (err) {
      if (err.code === "ENOENT") return;
      throw err;
    }

    try {
      const data = JSON.parse(raw);
      if (data?.version !== FORMAT_VERSION || typeof data.players !== "object") {
        throw new Error(`unrecognised format (version ${data?.version})`);
      }
      this.players = data.players;
    } catch (err) {
      const backup = `${this.file}.corrupt-${Date.now()}`;
      fs.renameSync(this.file, backup);
      console.warn(`⚠️  Could not read ${this.file} (${err.message}). Moved it to ${backup} and starting fresh.`);
    }
  }

  /**
   * Writes the data file if anything changed since the last save.
   * Writes to a temp file and renames it, so a crash mid-write never leaves a
   * half-written file behind.
   */
  save(todayKey) {
    if (!this.dirty) return;
    if (todayKey) this.prune(todayKey);

    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ version: FORMAT_VERSION, players: this.players }, null, 2));
    fs.renameSync(tmp, this.file);
    this.dirty = false;
  }

  /** Drops per-day counts older than retainDays. All-time totals are kept. */
  prune(todayKey) {
    const oldestKept = shiftDayKey(todayKey, this.retainDays - 1);
    for (const record of Object.values(this.players)) {
      for (const day of Object.keys(record.days)) {
        if (day < oldestKept) delete record.days[day];
      }
    }
  }

  addSteps(playerId, name, steps, day) {
    if (steps <= 0) return;
    const record = (this.players[playerId] ??= { name, total: 0, days: {} });
    if (name) record.name = name;
    record.total += steps;
    record.days[day] = (record.days[day] ?? 0) + steps;
    this.dirty = true;
  }

  /** Keeps a player's display name current even when they are standing still. */
  rename(playerId, name) {
    const record = this.players[playerId];
    if (record && name && record.name !== name) {
      record.name = name;
      this.dirty = true;
    }
  }

  /** @param {"today" | "week" | "all"} period */
  stepsFor(playerId, period, todayKey) {
    const record = this.players[playerId];
    if (!record) return 0;
    if (period === "all") return record.total;
    const days = period === "today" ? [todayKey] : recentDayKeys(todayKey, 7);
    return days.reduce((sum, day) => sum + (record.days[day] ?? 0), 0);
  }

  /**
   * Players ranked by steps in `period`, most first. Players with 0 steps in
   * the period are left out.
   *
   * @returns {{ playerId: string, name: string, steps: number }[]}
   */
  ranking(period, todayKey) {
    return Object.entries(this.players)
      .map(([playerId, record]) => ({
        playerId,
        name: record.name,
        steps: this.stepsFor(playerId, period, todayKey),
      }))
      .filter((entry) => entry.steps > 0)
      .sort((a, b) => b.steps - a.steps || a.name.localeCompare(b.name));
  }
}

module.exports = { StepStore, PERIODS };
