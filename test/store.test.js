"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { StepStore } = require("../src/store");

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "steps-")), "nested", "steps.json");

test("adds steps per day and all time", () => {
  const s = new StepStore({ file: tmpFile(), retainDays: 31 });
  s.addSteps("a", "Ada", 5, "2026-12-13");
  s.addSteps("a", "Ada", 7, "2026-12-14");
  assert.equal(s.stepsFor("a", "today", "2026-12-14"), 7);
  assert.equal(s.stepsFor("a", "week", "2026-12-14"), 12);
  assert.equal(s.stepsFor("a", "all", "2026-12-14"), 12);
  assert.equal(s.stepsFor("nobody", "all", "2026-12-14"), 0);
});

test("week covers exactly the last 7 days", () => {
  const s = new StepStore({ file: tmpFile(), retainDays: 31 });
  s.addSteps("a", "Ada", 1, "2026-12-08");
  s.addSteps("a", "Ada", 10, "2026-12-07");
  assert.equal(s.stepsFor("a", "week", "2026-12-14"), 1);
});

test("ranking sorts by steps, breaks ties by name, and skips zero", () => {
  const s = new StepStore({ file: tmpFile(), retainDays: 31 });
  s.addSteps("b", "Bea", 5, "2026-12-14");
  s.addSteps("a", "Ada", 5, "2026-12-14");
  s.addSteps("c", "Cy", 9, "2026-12-14");
  s.addSteps("d", "Dee", 3, "2026-12-01");
  assert.deepEqual(
    s.ranking("today", "2026-12-14").map((e) => e.name),
    ["Cy", "Ada", "Bea"],
  );
  assert.equal(s.ranking("all", "2026-12-14").length, 4);
});

test("keeps names current", () => {
  const s = new StepStore({ file: tmpFile(), retainDays: 31 });
  s.addSteps("a", "Ada", 1, "2026-12-14");
  s.rename("a", "Ada L.");
  assert.equal(s.players.a.name, "Ada L.");
  s.rename("ghost", "Nobody");
  assert.equal(s.players.ghost, undefined, "renaming an unknown player does not create one");
});

test("saves, reloads, and only writes when something changed", () => {
  const file = tmpFile();
  const s = new StepStore({ file, retainDays: 31 });
  s.save("2026-12-14");
  assert.equal(fs.existsSync(file), false, "nothing to save yet");

  s.addSteps("a", "Ada", 4, "2026-12-14");
  s.save("2026-12-14");
  const reloaded = new StepStore({ file, retainDays: 31 });
  reloaded.load();
  assert.equal(reloaded.stepsFor("a", "today", "2026-12-14"), 4);
  assert.equal(fs.existsSync(`${file}.tmp`), false);
});

test("prunes old days on save but keeps the all-time total", () => {
  const file = tmpFile();
  const s = new StepStore({ file, retainDays: 7 });
  s.addSteps("a", "Ada", 100, "2026-11-01");
  s.addSteps("a", "Ada", 1, "2026-12-08");
  s.save("2026-12-14");
  assert.deepEqual(Object.keys(s.players.a.days), ["2026-12-08"]);
  assert.equal(s.players.a.total, 101);
});

test("moves a corrupt file aside instead of overwriting it", () => {
  const file = tmpFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "{ not json");
  const s = new StepStore({ file, retainDays: 31 });
  const warn = console.warn;
  console.warn = () => {};
  try {
    s.load();
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(s.players, {});
  const backups = fs.readdirSync(path.dirname(file)).filter((f) => f.includes(".corrupt-"));
  assert.equal(backups.length, 1);
});
