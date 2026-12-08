/**
 * The King Beneath (`king-beneath`, K♣; DESIGN_BIBLE §14.5/§14.6): a towering cave monster (the user, 2026-12-08: "a
 * monster type figure that fits the glowy cavey vibe"). Indigo stone and roots, a mane of cyan crystals and glowing caps
 * down his back, a crown of amber lanterns grown into his brow, a cyan heart-light cracking through his chest, huge
 * clawed fists. The Sovereign DNA is `kingKit.ts` (armoured front, crown pogo ×1.5, slam, cleave, decree, phase 2's
 * harder variants); this file is his signature:
 * - **Ground Slam** (both fists rise, the cavern groans; 84-tick tell): the fists pound the floor just ahead, a shockwave
 *   both ways, and the quake shakes crystals loose from the roof over Nil: each shivers over a glowing floor marker for
 *   60 ticks, then falls. Answer: jump the wave (1 tile tall) and step off the markers; a falling crystal is a pogo.
 *   Stuck 1.5 s: his guard is open (the punish window). Phase 2: the Double Slam (one more crystal on the second blow).
 * - **Claw Rake** (his Overhead Cleave, 78): the arm drawn back, then a raking swipe in front as he steps in. Answer:
 *   back out of reach or get behind him. Phase 2: the Backhand.
 * - **Royal Decree: Cave-In** (96, the bell tolls twice, the roof cracks above every column but one): the ceiling comes
 *   down in a wave of rubble columns racing out from the safe lane the heart-light marks. Answer: stand in the lane.
 *   Phase 2: a narrower lane, and a second wave: the lane jumps 7–11 tiles to the roomier side and the roof comes down
 *   again around it.
 * - **Phase 2 (50%): the dark.** The roar flares the crystals; the room goes dark (the arena stream reacts to the `roar`
 *   beat) and only the crown's lanterns, the crystals and the heart light him.
 * Pure: `ctx.rng` only.
 */
import type { ActorContext, AttackDef, BossDef } from '../../../schema/index.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { CLUBS } from '../../palettes.ts';
import { ceilingAt, clampX, commonAttacks, DECREE_ANIMS, KING, kingAnims, kingDef, kingPhases, makeKing, worldBox, type KingSpec, type Self } from './kingKit.ts';

const amber = CLUBS.ramps['amber']!;
const bio = CLUBS.ramps['biolume']!;

export const BENEATH = {
  /** Slam: crystals shaken loose by the first blow and by the Double Slam's second; the marker and the fall are `crystal.ts`'s. */
  crystals: [2, 1] as const,
  /** The slam lands where his fists meet the floor (tiles ahead of him). */
  slamAhead: 2.4,
  /**
   * Cave-in: the lane's half width (phase 1 / 2, tiles), the column spacing and half width, the crash stagger (ticks per
   * tile), the active lengths (phase 1 / 2). Phase 2's second wave: the lane jumps `shift` tiles at active tick `again`,
   * its columns crash `lead` ticks later (plus the stagger).
   */
  cave: { lane: [2.8, 2.2] as const, space: 3.2, half: 1.3, stagger: [2.2, 1.7] as const, first: 12, hold: 10, pick: 24, active: [84, 176] as const, dust: 8, again: 64, lead: 48, shift: [7, 11] as const },
} as const;

const ATTACKS: Record<string, AttackDef> = commonAttacks({ active: BENEATH.cave.active[0], active2: BENEATH.cave.active[1] });

/** Cracks the roof over every column but the lane's: the columns crash `first` ticks after `from` on the decree clock, the near ones first. */
function crack(self: Self, lane: number, from: number, ph: 0 | 1): void {
  const s = self.state;
  const C = BENEATH.cave;
  for (let x = ARENA.minX + 1.6; x < ARENA.maxX - 1; x += C.space) {
    const d = Math.abs(x - lane);
    if (d < C.lane[ph] + C.half) continue;
    s.cols.push({ x, at: from + Math.round(d * C.stagger[ph]), half: C.half, k: 0 });
  }
}

/** Phase 2's second wave: the lane jumps from `from` to the roomier side, 7–11 tiles away. */
function shiftLane(from: number, ctx: ActorContext): number {
  const C = BENEATH.cave;
  const side = from - ARENA.minX > ARENA.maxX - from ? -1 : 1;
  return clampX(from + side * ctx.rng.int(C.shift[0], C.shift[1]), C.lane[1] + 1);
}

const SPEC: KingSpec = {
  fx: 'court.beneath',
  id: 'king-beneath',
  slamAhead: BENEATH.slamAhead,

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
        ctx.emit({ kind: 'shake', trauma: KING.shake.small });
      }
      if (k >= 0 && k < BENEATH.cave.hold) ctx.attackBox(self, worldBox(self, c.x - self.x - c.half, c.x - self.x + c.half, ARENA.ceilY - self.y, 0), 1);
    }
    const done = s.cols.every((c) => s.n - c.at > BENEATH.cave.hold + 4);
    if (done) s.lane = NaN;
    if (done && !s.attack.startsWith('decree')) s.cols = [];
    // The lane glows until the last column falls.
    if (!Number.isNaN(s.lane) && s.n % BENEATH.cave.dust === 0) ctx.emit({ kind: 'vfx', id: 'court.beneath.lane', x: s.lane, y: ARENA.floorY, dir: s.phase >= 2 ? 2 : 3 });
  },

  slamImpact(_self, ctx, _x, blow) {
    const n = BENEATH.crystals[blow === 0 ? 0 : 1];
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

  // Cave-In. Windup: the bell tolls, he raises his fists; at tick 24 the lane is picked near Nil and the columns cracked.
  // Active: the roof comes down in a wave racing out from the lane (the near columns first). Phase 2: a second wave.
  decree(self, atk, stage, t, ctx) {
    const s = self.state;
    const C = BENEATH.cave;
    const ph = atk.id === 'decree2' ? 1 : 0;
    if (stage === 'windup') {
      if (t < 40) s.dir = self.facing;
      if (t === C.pick) {
        s.lane = clampX(ctx.player.x + ctx.rng.int(-4, 4), C.lane[ph] + 1);
        s.aim.x = s.lane;
        s.cols = [];
        s.n = 0;
        crack(self, s.lane, atk.windup - C.pick + C.first, ph);
      }
      return;
    }
    if (t === 0) {
      beat(ctx, 'strike', self.x, self.y - 4, 2);
      ctx.emit({ kind: 'shake', trauma: KING.shake.big });
      ctx.emit({ kind: 'hitstop', ticks: 3 });
    }
    // Phase 2: the lane jumps and the roof cracks again around it.
    if (ph === 1 && t === C.again) {
      const from = s.aim.x;
      s.lane = shiftLane(from, ctx);
      crack(self, s.lane, s.n + C.lead, 1);
      ctx.emit({ kind: 'vfx', id: 'court.beneath.shift', x: from, y: ARENA.floorY, dir: s.lane - from });
      beat(ctx, 'tell', s.lane, ARENA.floorY - 1, 2);
    }
    if (t % 6 === 0) ctx.emit({ kind: 'vfx', id: 'court.beneath.decree', x: self.x, y: self.y, dir: t });
  },

  extra: {},

  // The roar: the crystals blaze, the lanterns flare, and the room goes dark.
  onPhase(self, phase, ctx) {
    ctx.emit({ kind: 'vfx', id: 'court.beneath.phase', x: self.x, y: self.y, dir: phase });
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 5.5, radius: 3, ticks: 72, color: amber[2]! });
  },
};

export const BENEATH_BRAIN = makeKing(SPEC);

export const KING_BENEATH_DEF: BossDef<ReturnType<typeof BENEATH_BRAIN.init>> = {
  ...kingDef('king-beneath', 'The King Beneath'),
  phases: kingPhases('decree'),
  attacks: ATTACKS,
  brain: BENEATH_BRAIN,
  view: {
    // `assets/court/grids/court-king-beneath.grid.ts` (built from the SpriteCook poses by `assets/court/gen/`; feet on the
    // bottom row): clips fit the stages (ticks at 120/s): a windup's frames ÷ fps ≈ its length with the glint on the last
    // frame; phase 2 repeats every clip suffixed `2` (the crystals blaze, a cyan rim); the roar (72) carries the change,
    // the death (20) the crumble.
    sheet: 'court-king-beneath',
    anims: kingAnims(DECREE_ANIMS),
    glow: { color: bio[0]!, radius: 3, flicker: true },
    // A cyan pool: the amber of his lanterns tinted the crystals green (the 2026-12-08 snaps).
    light: { color: bio[0]!, radius: 4.5, flicker: true },
  },
};
