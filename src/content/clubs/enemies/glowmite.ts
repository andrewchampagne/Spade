/**
 * Glowmite (`glowmite`, ♣ crawler, rank 2; DESIGN_BIBLE §13.2): a palm-sized cave mite, a teal carapace dotted with
 * cyan glow-spots and one amber eye. It patrols its ledge at 2.5 tiles/s, turning at walls and ledge ends (an
 * optional `patrol` prop caps its reach either side of its spawn). Contact only: it never attacks, so it has no
 * windup (BIOME_KIT §5). **Twist:** it dies in a light pulse, 5 tiles for 3 s, which lights a dark ledge for the
 * next jump. Answer: swing or pogo it; the pulse is a gift. Pure.
 */
import type { EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { patrol } from '../../../sim/level/actorsKit.ts';
import { secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const bio = CLUBS.ramps['biolume']!;

/** §13.2 numbers (ticks, tiles, tiles/s). The code owns them from here on. */
export const GLOWMITE = {
  speed: 2.5,
  /** Reach either side of its spawn when no `patrol` prop is set: the whole ledge. */
  range: Infinity,
  /** The death pulse (§13.2: 5 tiles, 3 s), centred on its body. */
  pulse: { radius: 5, ticks: secs(3), color: bio[0]! },
  /** Presentation (P3-AN-T06): a mote of glow-dust shed every this many ticks while it scuttles (a `vfx` event only). */
  dust: 24,
} as const;

/** Half its 14 px body, in tiles (ledge and wall checks). */
const HALF_W = 7 / 16;

export interface GlowmiteState {
  homeX: number;
  range: number;
}

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
const propsOf = (self: object): Readonly<Record<string, unknown>> => ('props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {});

export const GLOWMITE_BRAIN: EnemyBrain<GlowmiteState> = {
  init(self) {
    const p = propsOf(self)['patrol'];
    return { homeX: self.x, range: typeof p === 'number' && p > 0 ? p : GLOWMITE.range };
  },
  tick(self, ctx) {
    patrol(self, ctx, self.state, HALF_W, GLOWMITE.speed);
    if (self.vx !== 0 && (ctx.tick + self.uid * 5) % GLOWMITE.dust === 0)
      ctx.emit({ kind: 'vfx', id: 'glowmite.dust', x: self.x, y: self.y - 0.4, dir: self.facing });
  },
  onDeath(self, ctx) {
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 0.4, radius: GLOWMITE.pulse.radius, ticks: GLOWMITE.pulse.ticks, color: GLOWMITE.pulse.color });
  },
};

export const GLOWMITE_DEF: EnemyDef<GlowmiteState> = {
  id: 'glowmite',
  name: 'Glowmite',
  suit: 'C',
  role: 'crawler',
  size: 'S',
  hp: 20,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -7, y: -10, w: 14, h: 10 },
  knockback: 1,
  pogo: true,
  threat: 1,
  brain: GLOWMITE_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-glowmite.grid.ts` (24×14 frames, feet on the bottom row; P3-AN-T06). No attack: windup
    // and attack alias the idle frames so every required clip exists. move: two tripod gait cycles per loop at 20 fps
    // (a stance sweeps 4.4 px while the body runs 4 px: the feet don't skate); death fits the 40-tick death.
    sheet: 'clubs-glowmite',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 20 },
      windup: { frames: 6, fps: 6 },
      attack: { frames: 6, fps: 6 },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    glow: { color: bio[0]!, radius: 2 },
    light: { color: bio[0]!, radius: 1.5, flicker: true },
  },
};
