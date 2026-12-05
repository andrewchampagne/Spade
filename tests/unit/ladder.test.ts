/**
 * Ladders ('H'; the user, 2026-12-05: the chains in 8♣–10♣ were "too slow … can you make it something more like a
 * ladder?"): taken with W (never caught by falling past one), climbed at `MECHANICS.ladderUp`/`ladderDown`, the top
 * cell stood on like a one-way (level with a ledge beside it), S on the top climbs down, Space jumps off.
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { validateLevel } from '../../src/sim/level/validate.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { BASE_MODS, createPlayer, JUMP_V, NO_INPUT, stepPlayer, type ControllerEnv, type PlayerInput, type PlayerState } from '../../src/sim/platformer/controller.ts';
import { T, TileMap } from '../../src/sim/platformer/tilemap.ts';
import { MECHANICS } from '../../src/sim/tuning.ts';

const reg = createRegistry([core]);
const input = (p: Partial<PlayerInput> = {}): PlayerInput => ({ ...NO_INPUT, ...p });
const feet = (p: PlayerState): number => (p.y + p.h) / SUB;
const cx = (p: PlayerState): number => (p.x + p.w / 2) / SUB;

/**
 * A room with its floor at row 20, a ledge (rows 10–11) from the right wall to x 13, and a ladder at x 12 from the
 * floor up through the ledge's row 10 (its top cell, level with the ledge's top).
 */
function ladderRoom(): { map: TileMap; env: ControllerEnv } {
  const map = new TileMap(40, 24);
  for (let x = 0; x < 40; x++) for (let y = 20; y < 24; y++) map.set(x, y, T.Solid);
  for (let y = 0; y < 24; y++) {
    map.set(0, y, T.Solid);
    map.set(39, y, T.Solid);
  }
  for (let x = 0; x < 40; x++) map.set(x, 0, T.Solid);
  for (let x = 13; x < 39; x++) for (let y = 10; y < 12; y++) map.set(x, y, T.Solid);
  for (let y = 10; y < 20; y++) map.set(12, y, T.Ladder);
  return { map, env: { map, mods: BASE_MODS } };
}

function run(p: PlayerState, env: ControllerEnv, inp: PlayerInput, ticks: number): void {
  for (let i = 0; i < ticks; i++) stepPlayer(p, inp, env);
}

describe('ladders (H)', () => {
  it('the top cell is a one-way; the rest of the ladder is open air', () => {
    const { map } = ladderRoom();
    expect(map.oneWay(12, 10)).toBe(true);
    expect(map.oneWay(12, 11)).toBe(false);
    expect(map.solid(12, 15)).toBe(false);
  });

  it('W at its foot takes it; it climbs ladderUp tiles/s and holds still without gravity', () => {
    const { env } = ladderRoom();
    const p = createPlayer(12.2, 20);
    run(p, env, NO_INPUT, 10);
    expect(p.grounded).toBe(true);
    stepPlayer(p, input({ up: true }), env);
    expect(p.ladder).toBe(12);
    expect(cx(p)).toBeCloseTo(12.5, 1);
    const y0 = feet(p);
    run(p, env, input({ up: true }), 30);
    expect(y0 - feet(p)).toBeCloseTo((30 / 120) * MECHANICS.ladderUp, 1);
    const y1 = feet(p);
    run(p, env, NO_INPUT, 60);
    expect(feet(p)).toBe(y1);
    expect(p.ladder).toBe(12);
  });

  it('climbing past the top stands Nil on it, level with the ledge, and he walks off onto the ledge', () => {
    const { env } = ladderRoom();
    const p = createPlayer(12.5, 20);
    run(p, env, input({ up: true }), 240);
    expect(p.ladder).toBe(-1);
    expect(p.grounded).toBe(true);
    expect(feet(p)).toBe(10);
    run(p, env, input({ right: true }), 40);
    expect(feet(p)).toBe(10);
    expect(cx(p)).toBeGreaterThan(14);
    expect(p.grounded).toBe(true);
  });

  it('S on the top climbs down onto it, ladderDown tiles/s, and stands on the floor at its foot', () => {
    const { env } = ladderRoom();
    const p = createPlayer(15, 10);
    run(p, env, NO_INPUT, 10);
    run(p, env, input({ left: true }), 30);
    run(p, env, NO_INPUT, 30);
    // Walk back onto the ladder's top.
    while (cx(p) > 12.6) stepPlayer(p, input({ left: true }), env);
    run(p, env, NO_INPUT, 30);
    expect(feet(p)).toBe(10);
    stepPlayer(p, input({ down: true }), env);
    expect(p.ladder).toBe(12);
    const y0 = feet(p);
    run(p, env, input({ down: true }), 20);
    expect(feet(p) - y0).toBeCloseTo((21 / 120) * MECHANICS.ladderDown, 0);
    run(p, env, input({ down: true }), 120);
    expect(p.ladder).toBe(-1);
    expect(p.grounded).toBe(true);
    expect(feet(p)).toBe(20);
  });

  it('falling past one never catches it; W held in the air does', () => {
    const { env } = ladderRoom();
    const p = createPlayer(12.5, 14);
    run(p, env, NO_INPUT, 90);
    expect(p.ladder).toBe(-1);
    expect(feet(p)).toBe(20);
    const q = createPlayer(12.5, 14);
    stepPlayer(q, NO_INPUT, env);
    stepPlayer(q, input({ up: true }), env);
    expect(q.ladder).toBe(12);
  });

  it('Space jumps off: a full jump, sideways toward the input; S + Space lets go and drops', () => {
    const { env } = ladderRoom();
    const p = createPlayer(12.5, 20);
    run(p, env, input({ up: true }), 30);
    stepPlayer(p, input({ jumpPressed: true, jumpHeld: true, left: true }), env);
    expect(p.ladder).toBe(-1);
    expect(p.jumping).toBe(true);
    expect(p.vx).toBeLessThanOrEqual(-MECHANICS.ladderJumpVx + 1);
    expect(p.vy).toBeLessThan(-JUMP_V * 0.9);
    const q = createPlayer(12.5, 20);
    run(q, env, input({ up: true }), 40);
    stepPlayer(q, input({ down: true, jumpPressed: true }), env);
    expect(q.ladder).toBe(-1);
    run(q, env, NO_INPUT, 90);
    expect(feet(q)).toBe(20);
  });

  it('S + Space on the top drops through it', () => {
    const { env } = ladderRoom();
    const p = createPlayer(12.5, 10);
    run(p, env, NO_INPUT, 20);
    expect(feet(p)).toBe(10);
    stepPlayer(p, input({ down: true, jumpPressed: true, jumpHeld: true }), env);
    run(p, env, input({ down: true }), 3);
    run(p, env, NO_INPUT, 90);
    expect(feet(p)).toBe(20);
  });

  it('climbing down off the foot of a hanging ladder drops Nil', () => {
    const { map, env } = ladderRoom();
    for (let y = 16; y < 20; y++) map.set(12, y, T.Empty); // the ladder now ends at row 15, 4 over the floor
    const p = createPlayer(12.5, 10);
    run(p, env, NO_INPUT, 10);
    stepPlayer(p, input({ down: true }), env);
    expect(p.ladder).toBe(12);
    run(p, env, input({ down: true }), 90); // until his hands pass its last rung
    expect(p.ladder).toBe(-1);
    run(p, env, NO_INPUT, 60);
    expect(feet(p)).toBe(20);
    expect(p.grounded).toBe(true);
  });

  it('the validator climbs ladders: a wall only a ladder gets over is beatable, and not without it', () => {
    // A Joker-sized box (no seals): a wall at x 24–25 from row 8 down; a ladder at x 23 from the floor to row 8 (its top,
    // level with the wall's top): climb it, stand on its top, step onto the wall and drop to the exit side.
    const grid = (ladder: boolean): string[] =>
      Array.from({ length: 34 }, (_, y) =>
        Array.from({ length: 50 }, (_, x) => (x >= 24 && x <= 25 && y >= 8 ? '#' : ladder && x === 23 && y >= 8 ? 'H' : '.')).join(''),
      );
    const check = (ladder: boolean) =>
      validateLevel(buildLevel({ id: 'JK1', name: 'ladder fixture', test: true, legend: {}, grid: grid(ladder) }, parseCard('JK1')), reg);
    expect(check(false).errors.some((e) => e.includes('exit is not reachable'))).toBe(true);
    expect(check(true).errors).toEqual([]);
  });
});
