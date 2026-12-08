/**
 * The pogo bell (`bell`, ♠ hazard S; BIOME_KIT §4; progress/P3-SPADES.md's roster): a bronze funeral bell on a pearl
 * yoke, hung from the ceiling on a bronze chain. Never dies, never hurts (contact 0): it is a pogo surface (a hazard,
 * so every weapon bounces at least the base pogo off it) and a toll. Every hit rings it: the bell swings away from the
 * blow (a side hit clangs Nil back, as a 0-damage hit does), a pale ring of sound and a bronze shimmer, and the toll
 * steps down a descending chime (`enemy.bell.ring`, `.2`, `.3`, `.4`, then round again), so a chain of pogos plays a
 * peal.
 *
 * Placement: the cell directly under its anchor (the solid tile above), `props: { ceiling: true, hang: n }`. `hang` is
 * 0–3 tiles of chain between the anchor and the bell's top (default 1; a bell flush under its ceiling can't be pogoed,
 * since Nil can never get above it). The chain is art only (not solid): Nil jumps in beside it and strikes down. Seated
 * in `init` the way the ♣ stalactite finds its ceiling (copied, never imported). Pure.
 */
import type { Actor, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { propsOf } from './variant.ts';

/** Starting values (P3-SP-T05). The code owns them from here on; tuning goes in the progress file. */
export const BELL = {
  /** Chain length (tiles) when the placement gives none, and the most it may have. */
  hang: 1,
  maxHang: 3,
  /** Clip rates by chain length (0–3): a longer chain swings slower (the sway and the 16-frame ring). */
  idleFps: [6, 5, 4.5, 4],
  ringFps: [16, 14, 12, 11],
  ringFrames: 16,
  /** The tolls, stepping down a descending chime with each hit (then round again). */
  tolls: ['enemy.bell.ring', 'enemy.bell.ring.2', 'enemy.bell.ring.3', 'enemy.bell.ring.4'],
} as const;

export interface BellState {
  hang: number;
  homeX: number;
  homeY: number;
  /** Hits taken (the toll's step); ticks left of the ring clip; which ring clip plays (`ring` / `ringB`). */
  hits: number;
  ringing: number;
  alt: boolean;
}

/** The clip for this bell's chain: hang 1 plays the plain names, the others an `H<n>` suffix. */
export const bellClip = (hang: number, clip: string): string => (hang === 1 ? clip : `${clip}H${hang}`);

/** The ring clip's length in ticks for a chain. */
export const ringTicks = (hang: number): number => Math.ceil((BELL.ringFrames * TICK_HZ) / BELL.ringFps[hang]!);

const centreY = (self: Actor<BellState>): number => self.y - 7 / 16;

export const BELL_BRAIN: EnemyBrain<BellState> = {
  init(self, ctx) {
    const p = propsOf(self);
    const want = typeof p['hang'] === 'number' ? Math.round(p['hang']) : BELL.hang;
    let hang = Math.max(0, Math.min(BELL.maxHang, want));
    // The placement cell, then up to its anchor (the nearest solid above; a little slack, as the stalactite seats).
    const tx = Math.floor(self.x);
    let top = Math.ceil(self.y - 1e-6) - 1;
    for (let k = 0; k < 3 && !ctx.solid(tx, top - 1); k++) top--;
    // The chain never runs the bell into the floor: shorten it until the bell's cell is open.
    while (hang > 0 && ctx.solid(tx, top + hang)) hang--;
    self.y = top + 1 + hang;
    self.gravity = 0;
    self.collides = false;
    self.vx = 0;
    self.vy = 0;
    self.anim = bellClip(hang, 'idle');
    return { hang, homeX: self.x, homeY: self.y, hits: 0, ringing: 0, alt: false };
  },
  tick(self) {
    const s = self.state;
    // Fixed to its chain: nothing moves it.
    self.x = s.homeX;
    self.y = s.homeY;
    self.vx = 0;
    self.vy = 0;
    self.gravity = 0;
    if (s.ringing > 0) {
      s.ringing--;
      self.anim = bellClip(s.hang, s.alt ? 'ringB' : 'ring');
      return;
    }
    self.anim = bellClip(s.hang, 'idle');
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // It swings away from the blow (a strike from straight above: the other way from its last swing).
    const dx = self.x - hit.fromX;
    self.facing = Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : self.facing === 1 ? -1 : 1;
    s.alt = !s.alt;
    s.ringing = ringTicks(s.hang);
    self.anim = bellClip(s.hang, s.alt ? 'ringB' : 'ring');
    ctx.emit({ kind: 'cue', id: BELL.tolls[s.hits % BELL.tolls.length]!, x: self.x, y: centreY(self) });
    ctx.emit({ kind: 'vfx', id: 'spades.bell.ring', x: self.x, y: centreY(self), dir: self.facing });
    s.hits++;
    return 0;
  },
};

const anims: Record<string, { frames: number; fps: number; loop?: boolean }> = {};
for (const hang of [0, 1, 2, 3]) {
  anims[bellClip(hang, 'idle')] = { frames: 8, fps: BELL.idleFps[hang]! };
  anims[bellClip(hang, 'ring')] = { frames: BELL.ringFrames, fps: BELL.ringFps[hang]!, loop: false };
  anims[bellClip(hang, 'ringB')] = { frames: BELL.ringFrames, fps: BELL.ringFps[hang]!, loop: false };
}

export const BELL_DEF: EnemyDef<BellState> = {
  id: 'bell',
  name: 'Pogo Bell',
  suit: 'S',
  role: 'hazard',
  size: 'S',
  hp: 20,
  contactDamage: 0,
  gold: 0,
  hitbox: { x: -8, y: -14, w: 16, h: 13 },
  knockback: 0,
  pogo: true,
  threat: 0,
  brain: BELL_BRAIN,
  view: {
    // `assets/spades/grids/spades-bell.grid.ts`: 48×64 frames, the lip on the bottom row, the bell in the bottom 16 rows
    // and its chain up to the anchor above (`H<n>` clips per chain length; hang 1 plain). The required clips are the
    // rest pose (`move` the sway): the bell never walks, winds up, strikes, flinches or dies.
    sheet: 'spades-bell',
    anims: {
      ...anims,
      move: { frames: 8, fps: BELL.idleFps[1] },
      windup: { frames: 1, fps: 1 },
      attack: { frames: 1, fps: 1 },
      hurt: { frames: 1, fps: 1 },
      death: { frames: 1, fps: 1 },
    },
    // Its lit bronze against the dark storm hem.
    rim: SPADES.ramps['pearl']![2]!,
  },
};
