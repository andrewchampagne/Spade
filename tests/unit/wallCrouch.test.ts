/**
 * P2-T16.2 (the user's ask): wall slide and wall jump, crouch, and the sword cutting light shots.
 */
import { describe, expect, it } from 'vitest';
import type { ProjectileSpec } from '../../src/schema/index.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { BASE_MODS, CROUCH_H, createPlayer, FEEL, NO_INPUT, PLAYER_H, stepPlayer, type PlayerInput, type PlayerState } from '../../src/sim/platformer/controller.ts';
import { T, TileMap } from '../../src/sim/platformer/tilemap.ts';
import { HitRegistry } from '../../src/sim/level/hits.ts';
import { Projectiles } from '../../src/sim/level/projectiles.ts';

/** A tall room: solid side walls (columns 0 and w−1), a floor at row `floor`. */
function room(w = 30, h = 40, floor = 35): TileMap {
  const m = new TileMap(w, h);
  for (let x = 0; x < w; x++) for (let y = floor; y < h; y++) m.set(x, y, T.Solid);
  for (let y = 0; y < h; y++) {
    m.set(0, y, T.Solid);
    m.set(w - 1, y, T.Solid);
  }
  return m;
}

const input = (p: Partial<PlayerInput>): PlayerInput => ({ ...NO_INPUT, ...p });
const feet = (p: PlayerState): number => (p.y + p.h) / SUB;
const step = (p: PlayerState, map: TileMap, i: Partial<PlayerInput> = {}): void => stepPlayer(p, input(i), { map, mods: BASE_MODS });
/** Nil airborne, his left side against the left wall. */
function onLeftWall(map: TileMap, yFeet = 10): PlayerState {
  const p = createPlayer(2, yFeet);
  p.x = SUB; // flush with column 0
  for (let t = 0; t < 30; t++) step(p, map, { left: true });
  return p;
}

describe('wall slide and wall jump (P2-T16.2)', () => {
  it('holding into a wall while falling slides at most wallSlideMax, facing away', () => {
    const map = room();
    const p = onLeftWall(map);
    expect(p.wallSlide).toBe(-1);
    expect(p.facing).toBe(1);
    expect(p.vy).toBeLessThanOrEqual(FEEL.wallSlideMax + 1e-9);
    expect(p.vy).toBeGreaterThan(0);
  });

  it('without holding into the wall, Nil just falls', () => {
    const map = room();
    const p = createPlayer(2, 10);
    p.x = SUB;
    for (let t = 0; t < 30; t++) step(p, map);
    expect(p.wallSlide).toBe(0);
    expect(p.vy).toBeGreaterThan(FEEL.wallSlideMax);
  });

  it('a jump on the wall kicks away, steering locked briefly, then he can climb back', () => {
    const map = room();
    const p = onLeftWall(map);
    const x0 = p.x;
    const y0 = feet(p);
    step(p, map, { left: true, jumpPressed: true, jumpHeld: true });
    expect(p.vx).toBeGreaterThan(0);
    expect(p.vy).toBeLessThan(0);
    for (let t = 0; t < FEEL.wallJumpLockTicks - 2; t++) step(p, map, { left: true, jumpHeld: true });
    expect(p.x).toBeGreaterThan(x0);
    let back = -1;
    for (let t = 0; t < 90 && back < 0; t++) {
      step(p, map, { left: true, jumpHeld: true });
      if (p.x === x0) back = t;
    }
    expect(back).toBeGreaterThan(0); // back on the wall within 0.75 s
    expect(feet(p)).toBeLessThan(y0 - 2); // and higher
  });

  it('one wall can be climbed by wall jumping again and again', () => {
    const map = room();
    const p = onLeftWall(map, 30);
    const y0 = feet(p);
    let jumps = 0;
    for (let t = 0; t < 360; t++) {
      const jump = p.wallSlide !== 0;
      if (jump) jumps++;
      step(p, map, { left: true, jumpPressed: jump, jumpHeld: true });
    }
    expect(jumps).toBeGreaterThanOrEqual(3);
    expect(feet(p)).toBeLessThan(y0 - 6);
  });

  it('a jump just after leaving the wall still wall jumps (wall coyote)', () => {
    const map = room();
    const p = onLeftWall(map);
    step(p, map, { right: true }); // let go
    step(p, map, { right: true });
    step(p, map, { right: true, jumpPressed: true, jumpHeld: true });
    expect(p.vy).toBeLessThan(0);
    expect(p.vx).toBeGreaterThan(0);
  });
});

describe('crouch (P2-T16.2)', () => {
  const grounded = (map: TileMap): PlayerState => {
    const p = createPlayer(10.5, 35);
    for (let t = 0; t < 60; t++) step(p, map);
    expect(p.grounded).toBe(true);
    return p;
  };

  it('holding S on the ground crouches in place: shorter body, same feet, no walking', () => {
    const map = room();
    const p = grounded(map);
    const f = feet(p);
    const x = p.x;
    for (let t = 0; t < 40; t++) step(p, map, { down: true, right: true });
    expect(p.crouch).toBe(true);
    expect(p.h).toBe(CROUCH_H);
    expect(feet(p)).toBe(f);
    expect(p.x).toBe(x);
    expect(p.facing).toBe(1);
    step(p, map, { down: true, left: true });
    expect(p.facing).toBe(-1); // turning is allowed
    step(p, map);
    expect(p.crouch).toBe(false);
    expect(p.h).toBe(PLAYER_H);
    expect(feet(p)).toBe(f);
  });

  it('stays crouched under a low ceiling, crawls out, and stands once clear', () => {
    const map = room();
    const p = grounded(map);
    step(p, map, { down: true });
    const tx = Math.floor((p.x + p.w / 2) / SUB);
    map.set(tx, 33, T.Solid); // the standing head's row
    for (let t = 0; t < 5; t++) step(p, map);
    expect(p.crouch).toBe(true);
    // Never stuck: with S let go but no room to stand, he crawls (slowly) and stands when clear.
    const x = p.x;
    step(p, map, { right: true });
    for (let t = 0; t < 10; t++) step(p, map, { right: true });
    expect(p.crouch).toBe(true);
    expect(p.x).toBeGreaterThan(x);
    for (let t = 0; t < 60; t++) step(p, map, { right: true });
    expect(p.crouch).toBe(false);
  });

  it('S + Space on solid ground still jumps', () => {
    const map = room();
    const p = grounded(map);
    step(p, map, { down: true });
    step(p, map, { down: true, jumpPressed: true, jumpHeld: true });
    expect(p.vy).toBeLessThan(0);
    for (let t = 0; t < 5; t++) step(p, map, { jumpHeld: true });
    expect(p.crouch).toBe(false);
  });
});

describe('the sword cuts light shots (P2-T16.2)', () => {
  const host = () => {
    let uid = 0;
    return {
      map: room(), hits: new HitRegistry(), event: () => {}, attackNil: () => false,
      nilAt: () => ({ x: 0, y: 0 }), ownerAt: () => null, cueOf: () => null, setTile: () => {}, uid: () => ++uid,
    };
  };
  const shot = (x: number, extra: Partial<ProjectileSpec> = {}): ProjectileSpec => ({
    sprite: 's', x, y: 10, vx: 0, vy: 0, damage: 1, radius: 3, life: 600, ...extra,
  });

  it('light hostile shots in the box die; heavy and friendly ones and those outside survive', () => {
    const pr = new Projectiles(host());
    const light = pr.fire(shot(5), 0);
    const heavy = pr.fire(shot(5, { heavy: true }), 0);
    const friendly = pr.fire(shot(5), 0, true);
    const far = pr.fire(shot(9), 0);
    const cut = pr.cut({ x0: 4, y0: 9, x1: 6, y1: 11 });
    expect(cut).toHaveLength(1);
    expect(light.dead).toBe(true);
    expect(heavy.dead).toBe(false);
    expect(friendly.dead).toBe(false);
    expect(far.dead).toBe(false);
  });
});
