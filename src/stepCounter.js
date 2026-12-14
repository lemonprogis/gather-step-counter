"use strict";

/**
 * Turns a stream of player positions into step counts.
 *
 * Gather positions are whole tiles, so one tile walked = one step. Each call
 * to `observe` compares a player's new position with the last one we saw:
 *
 *   - The first position we see for a player only sets a baseline (0 steps).
 *     That covers the bot starting up, players joining, and reconnects.
 *   - A map change is a teleport (portal, desk jump, respawn): 0 steps.
 *   - A jump further than `maxStepDistance` tiles is also a teleport: 0 steps.
 *   - Anything else counts its Manhattan distance in tiles.
 *
 * This class keeps no history beyond the last position, and it never touches
 * disk: totals belong to the store.
 */
class StepCounter {
  /** @param {{ maxStepDistance: number }} options */
  constructor({ maxStepDistance }) {
    this.maxStepDistance = maxStepDistance;
    /** @type {Map<string, { map: string, x: number, y: number }>} */
    this.lastPositions = new Map();
  }

  /**
   * Records a player's current position and returns the steps walked since the
   * previous one.
   *
   * @param {string} playerId
   * @param {{ map?: string, x?: number, y?: number }} position
   * @returns {number}
   */
  observe(playerId, { map, x, y }) {
    if (!Number.isInteger(x) || !Number.isInteger(y)) return 0;

    const current = { map: map ?? "", x, y };
    const previous = this.lastPositions.get(playerId);
    this.lastPositions.set(playerId, current);

    if (!previous || previous.map !== current.map) return 0;

    const distance = Math.abs(current.x - previous.x) + Math.abs(current.y - previous.y);
    return distance <= this.maxStepDistance ? distance : 0;
  }

  /** Drops a player's baseline, e.g. when they leave the space. */
  forget(playerId) {
    this.lastPositions.delete(playerId);
  }

  /** Drops every baseline, e.g. after the bot loses its connection. */
  reset() {
    this.lastPositions.clear();
  }
}

module.exports = { StepCounter };
