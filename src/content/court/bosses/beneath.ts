/**
 * The King Beneath (`king-beneath`, K♣; DESIGN_BIBLE §14.5/§14.6): a buried cave monarch, hunched under a mantle of
 * stalactite-spikes crusted with violet crystal, a hollow ribcage with a cyan lantern for a heart, an amber lantern-crown
 * and a crystal-headed scepter-maul. The Sovereign DNA is `kingKit.ts` (armoured front, crown pogo ×1.5, slam, cleave,
 * decree); this file is his signature, in Terraria-boss measure:
 * - **Ground Slam** (the maul rises, the cavern groans; 84-tick tell): a shockwave both ways along the floor, and the
 *   quake shakes crystals loose from the roof over Nil: each shivers over a glowing floor marker for 60 ticks, then
 *   falls. Answer: jump the wave (1 tile tall) and step off the markers; a falling crystal is a pogo. Stuck 1.5 s: his
 *   guard is open (the punish window).
 * - **Overhead Cleave** (78): a 3×4-tile arc as he steps in. Answer: back out of reach or get behind him.
 * - **Royal Decree: Cave-In** (96, the bell tolls twice, the roof cracks above every column but one): the ceiling comes
 *   down in a wave of rubble columns racing out from the safe lane. Answer: stand in the lane the lantern-light marks.
 * - **Heartlight** (90): the ribcage opens and the lantern-heart gathers, a line of cyan light tracks Nil then locks
 *   (at tick 50); a beam of cyan light sweeps that line for half a second. Answer: leave the locked line (jump it,
 *   or run clear of it). Spent afterwards (guard open, 150 ticks).
 * - **Phase 2 (50%): the dark.** The roar shatters his far pauldron and cracks the breastplate (cyan light leaks); the
 *   room goes dark (the arena stream reacts to the `roar` beat) and only the crown's lanterns and the heart light him;
 *   the slam drops three crystals, the cave-in's safe lane narrows and the heartlight holds longer.
 * Pure: `ctx.rng` only.
 */
import type { AttackDef, BossDef } from '../../../schema/index.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { CLUBS } from '../../palettes.ts';
import { faceNil } from '../../../sim/level/actorsKit.ts';
import { packBeam } from './fxCodes.ts';
import { boxAt, ceilingAt, clampX, clipOf, commonAttacks, kingDef, makeKing, worldBox, type KingSpec, type Self } from './kingKit.ts';

const amber = CLUBS.ramps['amber']!;
const bio = CLUBS.ramps['biolume']!;

export const BENEATH = {
  /** Slam: crystals shaken loose (phase 1 / 2); the marker and the fall are `crystal.ts`'s. */
  crystals: [2, 3] as const,
  /** Cave-in: the lane's half width (tiles), the column spacing and half width, the crash stagger (ticks per tile). */
  cave: { lane: [2.8, 2.0] as const, space: 3.2, half: 1.3, stagger: [2.2, 1.7] as const, first: 12, hold: 10, pick: 24, active: 84, dust: 8 },
  /** Heartlight: the tracking line locks at `lock`; the beam is live for `active` ticks. */
  beam: { windup: 90, lock: 50, active: [30, 42] as const, recover: 150, len: 26, step: 0.9, half: 0.75, damage: 1, maxAngle: 1.1, heartUp: 4.2, heartAhead: 0.4 },
} as const;

const ATTACKS: Record<string, AttackDef> = {
  ...commonAttacks(BENEATH.cave.active),
  // Weights: the slam and cleave carry the fight; the decree and the beam are the set pieces.
  beam: { id: 'beam', weight: 2, windup: BENEATH.beam.windup, active: BENEATH.beam.active[0], recover: BENEATH.beam.recover, damage: BENEATH.beam.damage },
};

/** The beam's angle (radians, screen y down) from the heart toward Nil, kept in the half-plane he faces. */
function aimAngle(self: Self, hx: number, hy: number, px: number, py: number): number {
  const ddx = Math.max(0.8, (px - hx) * self.facing);
  const rel = Math.max(-BENEATH.beam.maxAngle, Math.min(BENEATH.beam.maxAngle, Math.atan2(py - hy, ddx)));
  return self.facing === 1 ? rel : Math.PI - rel;
}

/** How far a ray from (x, y) at `ang` runs before a wall (tiles, ≤ the beam's reach). */
function rayLen(ctx: { solid(tx: number, ty: number): boolean }, x: number, y: number, ang: number): number {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (let d = 0.5; d < BENEATH.beam.len; d += 0.5) if (ctx.solid(Math.floor(x + c * d), Math.floor(y + s * d))) return d;
  return BENEATH.beam.len;
}

const SPEC: KingSpec = {
  fx: 'court.beneath',
  id: 'king-beneath',
  anims: { slam: { windup: 'slamWindup', active: 'slam', recover: 'recover' }, cleave: { windup: 'cleaveWindup', active: 'cleave', recover: 'rest' }, decree: { windup: 'decreeWindup', active: 'decree', recover: 'rest' } },

  // Rubble columns (the cave-in's): the cracks' dust before, the crash, and the damage while they land.
  tick(self, ctx) {
    const s = self.state;
    if (s.cols.length === 0) return;
    s.n++;
    for (const c of s.cols) {
      const k = s.n - c.at;
      // Dust sifting from the cracked roof above the column.
      if (k < 0 && s.n % BENEATH.cave.dust === 0) ctx.emit({ kind: 'vfx', id: 'court.beneath.crack', x: c.x, y: ceilingAt(ctx, c.x), dir: 1 });
      if (k >= -12 && k < 0) ctx.emit({ kind: 'vfx', id: 'court.beneath.fall', x: c.x, y: ARENA.ceilY + ((ARENA.floorY - ARENA.ceilY) * (k + 12)) / 12, dir: c.half });
      if (k === 0) {
        ctx.emit({ kind: 'vfx', id: 'court.beneath.rubble', x: c.x, y: ARENA.floorY, dir: c.half });
        ctx.emit({ kind: 'shake', trauma: 0.18 });
      }
      if (k >= 0 && k < BENEATH.cave.hold) ctx.attackBox(self, worldBox(self, c.x - self.x - c.half, c.x - self.x + c.half, ARENA.ceilY - self.y, 0), 1);
    }
    const done = s.cols.every((c) => s.n - c.at > BENEATH.cave.hold + 4);
    if (done) s.lane = NaN;
    if (done && s.attack !== 'decree') s.cols = [];
    // The lane glows until the last column falls.
    if (!Number.isNaN(s.lane) && s.n % BENEATH.cave.dust === 0) ctx.emit({ kind: 'vfx', id: 'court.beneath.lane', x: s.lane, y: ARENA.floorY, dir: s.phase >= 2 ? 2 : 3 });
  },

  slamImpact(self, ctx, _x) {
    const s = self.state;
    const n = BENEATH.crystals[s.phase >= 2 ? 1 : 0];
    const px = ctx.player.x;
    const side = ctx.rng.chance(0.5) ? 1 : -1;
    const xs = [px, px + side * 3.6, px - side * 3.6];
    for (let i = 0; i < n; i++) {
      const x = clampX(xs[i]!, 2);
      ctx.spawn('court-falling-crystal', Math.floor(x) + 0.5, ceilingAt(ctx, x) + 1);
    }
    ctx.emit({ kind: 'vfx', id: 'court.beneath.rockfall', x: px, y: ARENA.ceilY + 1, dir: 1 });
    beat(ctx, 'strike', px, ARENA.ceilY + 1, 1);
  },

  // Cave-In. Windup: the bell tolls, he raises the maul; at tick 24 the lane is picked near Nil and the columns cracked.
  // Active: the roof comes down in a wave racing out from the lane (the near columns first).
  decree(self, atk, stage, t, ctx) {
    const s = self.state;
    const C = BENEATH.cave;
    const ph = s.phase >= 2 ? 1 : 0;
    if (stage === 'windup') {
      if (t < 40) s.dir = self.facing;
      if (t === C.pick) {
        const lane = clampX(ctx.player.x + ctx.rng.int(-4, 4), C.lane[ph] + 1);
        s.lane = lane;
        s.cols = [];
        s.n = 0;
        for (let x = ARENA.minX + 1.6; x < ARENA.maxX - 1; x += C.space) {
          const d = Math.abs(x - lane);
          if (d < C.lane[ph] + C.half) continue;
          s.cols.push({ x, at: atk.windup - C.pick + C.first + Math.round(d * C.stagger[ph]), half: C.half, k: 0 });
        }
      }
      return;
    }
    if (t === 0) {
      beat(ctx, 'strike', self.x, self.y - 4, 2);
      ctx.emit({ kind: 'shake', trauma: 0.55 });
      ctx.emit({ kind: 'hitstop', ticks: 3 });
    }
    if (t % 6 === 0) ctx.emit({ kind: 'vfx', id: 'court.beneath.decree', x: self.x, y: self.y, dir: t });
  },

  extra: {
    // Heartlight. Windup: the ribcage opens, the heart gathers and a line of cyan tracks Nil until tick 50, then locks.
    // Active: the beam sweeps the locked line. Recover: spent, guard open.
    beam(self, _atk, stage, t, ctx) {
      const s = self.state;
      const B = BENEATH.beam;
      self.vx = 0;
      const hx = self.x + self.facing * B.heartAhead;
      const hy = self.y - B.heartUp;
      if (stage === 'windup') {
        self.anim = clipOf(s, 'beamWindup');
        if (t < B.lock) {
          faceNil(self, ctx, 0.8);
          s.aim.ang = aimAngle(self, hx, hy, ctx.player.x, ctx.player.y - 0.8);
        } else if (t === B.lock) {
          s.aim.locked = true;
          ctx.emit({ kind: 'vfx', id: 'court.beneath.lock', x: hx, y: hy, dir: self.facing });
        }
        s.aim.x = hx;
        s.aim.y = hy;
        s.aim.len = rayLen(ctx, hx, hy, s.aim.ang);
        if (t % 2 === 0 && t >= 14) ctx.emit({ kind: 'vfx', id: 'court.beneath.aim', x: hx, y: hy, dir: packBeam(s.aim.len, s.aim.ang) });
        if (t === 12) ctx.emit({ kind: 'vfx', id: 'court.beneath.open', x: hx, y: hy, dir: self.facing });
        return;
      }
      if (stage === 'recover') {
        self.anim = clipOf(s, 'rest');
        s.aim.locked = false;
        return;
      }
      self.anim = clipOf(s, 'beam');
      const active = B.active[s.phase >= 2 ? 1 : 0];
      if (t === 0) {
        beat(ctx, 'beam', hx, hy, 2);
        ctx.emit({ kind: 'shake', trauma: 0.4 });
      }
      if (t >= active) return;
      const c = Math.cos(s.aim.ang);
      const sn = Math.sin(s.aim.ang);
      for (let d = 1; d < s.aim.len; d += B.step) ctx.attackBox(self, boxAt(self, hx + c * d, hy + sn * d, B.half, B.half), B.damage);
      if (t % 2 === 0) {
        ctx.emit({ kind: 'vfx', id: 'court.beneath.beam', x: hx, y: hy, dir: packBeam(s.aim.len, s.aim.ang) });
        ctx.emit({ kind: 'light', x: hx + (c * s.aim.len) / 2, y: hy + (sn * s.aim.len) / 2, radius: 5, ticks: 6, color: bio[1]! });
      }
    },
  },

  // The roar: armour bursts off (the far pauldron, the breastplate), the lanterns flare, and the room goes dark.
  onPhase(self, phase, ctx) {
    ctx.emit({ kind: 'vfx', id: 'court.beneath.phase', x: self.x, y: self.y, dir: phase });
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 5.5, radius: 3, ticks: 72, color: amber[2]! });
  },
};

export const BENEATH_BRAIN = makeKing(SPEC);

export const KING_BENEATH_DEF: BossDef<ReturnType<typeof BENEATH_BRAIN.init>> = {
  ...kingDef('king-beneath', 'The King Beneath'),
  phases: [
    { at: 1, attacks: ['slam', 'cleave', 'decree', 'beam'] },
    { at: 0.5, attacks: ['slam', 'cleave', 'decree', 'beam'] },
  ],
  attacks: ATTACKS,
  brain: BENEATH_BRAIN,
  view: {
    // `assets/court/grids/court-king-beneath.grid.ts` (160×128, feet on the bottom row, the body centred): clips fit the
    // stages (ticks at 120/s): a windup's frames ÷ fps ≈ its length with the glint on the last frame; phase 2 repeats
    // every clip suffixed `2` (the damaged look); the roar (72) carries the transformation, the death (20) the crumble.
    sheet: 'court-king-beneath',
    anims: sheetAnims(),
    glow: { color: bio[0]!, radius: 3, flicker: true },
    light: { color: amber[2]!, radius: 4.5, flicker: true },
  },
};

type Anim = { frames: number; fps: number; loop?: boolean };
function sheetAnims(): Record<string, Anim> {
  const one: Record<string, Anim> = {
    idle: { frames: 8, fps: 8 },
    move: { frames: 8, fps: 10 },
    // Windups: 84 ticks → 12 @ 17 (the last frame at 77 carries the glint); the slam's strike 36 → 6 @ 20.
    slamWindup: { frames: 12, fps: 17, loop: false },
    slam: { frames: 6, fps: 20, loop: false },
    recover: { frames: 8, fps: 5 },
    cleaveWindup: { frames: 12, fps: 18, loop: false },
    cleave: { frames: 8, fps: 36, loop: false },
    rest: { frames: 8, fps: 8 },
    decreeWindup: { frames: 12, fps: 15, loop: false },
    decree: { frames: 6, fps: 10 },
    beamWindup: { frames: 10, fps: 13, loop: false },
    beam: { frames: 4, fps: 14 },
  };
  const out: Record<string, Anim> = { ...one };
  for (const [k, v] of Object.entries(one)) out[`${k}2`] = v;
  out['roar'] = { frames: 10, fps: 14, loop: false };
  out['death'] = { frames: 6, fps: 36, loop: false };
  return out;
}
