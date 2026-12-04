import { describe, expect, it } from 'vitest';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { BASE_MODS, createPlayer, FEEL, NO_INPUT, stepPlayer, type PlayerInput, type PlayerState } from '../../src/sim/platformer/controller.ts';
import { T, TileMap } from '../../src/sim/platformer/tilemap.ts';

/** An open room `w`×`h` with a floor row at `floor`, optional ledge cut (air) from `gapFrom` rightward. */
function room(w = 40, h = 20, floor = 15, gapFrom = w): TileMap {
  const m = new TileMap(w, h);
  for (let x = 0; x < w; x++) for (let y = floor; y < h; y++) if (x < gapFrom) m.set(x, y, T.Solid);
  for (let y = 0; y < h; y++) {
    m.set(0, y, T.Solid);
    m.set(w - 1, y, T.Solid);
  }
  return m;
}

const input = (p: Partial<PlayerInput>): PlayerInput => ({ ...NO_INPUT, ...p });
const feet = (p: PlayerState): number => (p.y + p.h) / SUB;

function settle(p: PlayerState, map: TileMap): void {
  for (let i = 0; i < 120; i++) stepPlayer(p, NO_INPUT, { map, mods: BASE_MODS });
}

describe('controller (DESIGN_BIBLE §3.1, the demo port)', () => {
  it('a full-hold jump peaks ≈ 4.2 tiles', () => {
    const map = room();
    const p = createPlayer(10.5, 15);
    settle(p, map);
    const start = feet(p);
    let peak = start;
    for (let t = 0; t < 120; t++) {
      stepPlayer(p, input({ jumpPressed: t === 0, jumpHeld: true }), { map, mods: BASE_MODS });
      peak = Math.min(peak, feet(p));
    }
    expect(start - peak).toBeGreaterThan(4.0);
    expect(start - peak).toBeLessThan(4.6);
  });

  it('a tap jump is cut short (variable jump)', () => {
    const map = room();
    const p = createPlayer(10.5, 15);
    settle(p, map);
    const start = feet(p);
    let peak = start;
    for (let t = 0; t < 120; t++) {
      stepPlayer(p, input({ jumpPressed: t === 0, jumpHeld: t < 3 }), { map, mods: BASE_MODS });
      peak = Math.min(peak, feet(p));
    }
    expect(start - peak).toBeLessThan(2);
  });

  it('coyote: a jump within 0.10 s of walking off a ledge still fires; later it does not', () => {
    const tryJumpAfter = (late: number): boolean => {
      const map = room(40, 20, 15, 12);
      const p = createPlayer(10.5, 15);
      settle(p, map);
      let airborne = -1;
      for (let t = 0; t < 200; t++) {
        const jump = airborne >= 0 && t === airborne + late;
        stepPlayer(p, input({ right: true, jumpPressed: jump, jumpHeld: jump }), { map, mods: BASE_MODS });
        if (airborne < 0 && !p.grounded) airborne = t;
        if (jump) return p.vy < 0;
      }
      return false;
    };
    expect(tryJumpAfter(FEEL.coyoteTicks - 2)).toBe(true);
    expect(tryJumpAfter(FEEL.coyoteTicks + 4)).toBe(false);
  });

  it('buffer: a jump pressed shortly before landing fires on landing', () => {
    const run = (early: number): boolean => {
      const map = room();
      const p = createPlayer(10.5, 10); // falls 5 tiles to the floor
      let landed = -1;
      // Find the landing tick first.
      const probe = createPlayer(10.5, 10);
      for (let t = 0; t < 200 && landed < 0; t++) {
        stepPlayer(probe, NO_INPUT, { map, mods: BASE_MODS });
        if (probe.grounded) landed = t;
      }
      for (let t = 0; t <= landed + 2; t++) stepPlayer(p, input({ jumpPressed: t === landed - early, jumpHeld: t >= landed - early }), { map, mods: BASE_MODS });
      return p.vy < 0;
    };
    expect(run(FEEL.bufferTicks - 3)).toBe(true);
    expect(run(FEEL.bufferTicks + 6)).toBe(false);
  });

  it('is deterministic: the same inputs give the same state hash', () => {
    const script = (seed: number): number => {
      const map = room();
      const p = createPlayer(5.5, 15);
      let h = 2166136261;
      for (let t = 0; t < 900; t++) {
        const k = (t * 7 + seed) % 97;
        stepPlayer(p, input({ right: k < 60, left: k > 80, jumpPressed: k % 23 === 0, jumpHeld: k % 23 < 12, attackPressed: k % 31 === 0 }), { map, mods: BASE_MODS });
        for (const v of [p.x, p.y, p.vx * 1000, p.vy * 1000, p.attackCooldown]) h = Math.imul(h ^ (Math.round(v) >>> 0), 16777619) >>> 0;
      }
      return h;
    };
    expect(script(1)).toBe(script(1));
    expect(script(1)).not.toBe(script(2));
  });
});
