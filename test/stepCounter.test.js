"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { StepCounter } = require("../src/stepCounter");

const at = (x, y, map = "office") => ({ map, x, y });

test("first sighting sets a baseline and counts nothing", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  assert.equal(c.observe("a", at(10, 10)), 0);
});

test("counts one step per tile walked", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  c.observe("a", at(10, 10));
  assert.equal(c.observe("a", at(11, 10)), 1);
  assert.equal(c.observe("a", at(11, 11)), 1);
  assert.equal(c.observe("a", at(11, 11)), 0, "standing still (e.g. turning) is not a step");
});

test("counts short multi-tile hops up to the limit", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  c.observe("a", at(0, 0));
  assert.equal(c.observe("a", at(2, 1)), 3);
});

test("ignores teleports further than the limit, then counts from the new spot", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  c.observe("a", at(0, 0));
  assert.equal(c.observe("a", at(40, 2)), 0);
  assert.equal(c.observe("a", at(41, 2)), 1);
});

test("ignores map changes even when the coordinates are close", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  c.observe("a", at(5, 5, "office"));
  assert.equal(c.observe("a", at(5, 6, "rooftop")), 0);
  assert.equal(c.observe("a", at(5, 7, "rooftop")), 1);
});

test("ignores positions without whole-number coordinates", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  c.observe("a", at(1, 1));
  assert.equal(c.observe("a", { map: "office", x: undefined, y: 2 }), 0);
  assert.equal(c.observe("a", at(1, 2)), 1, "the bad reading did not move the baseline");
});

test("tracks players independently", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  c.observe("a", at(0, 0));
  c.observe("b", at(50, 50));
  assert.equal(c.observe("a", at(1, 0)), 1);
  assert.equal(c.observe("b", at(50, 49)), 1);
});

test("forget and reset make the next sighting a fresh baseline", () => {
  const c = new StepCounter({ maxStepDistance: 3 });
  c.observe("a", at(0, 0));
  c.observe("b", at(0, 0));
  c.forget("a");
  assert.equal(c.observe("a", at(1, 0)), 0);
  c.reset();
  assert.equal(c.observe("b", at(1, 0)), 0);
});
