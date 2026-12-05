/**
 * Stalactite (`stalactite`, ♣ hazard; DESIGN_BIBLE §12.2, docs/BIOME_KIT.md §4): a crystal-tipped spike of cave stone
 * hung from the solid tile above its cell (`ceiling: true`). When Nil passes beneath (≤ 10 tiles below, within `reach`
 * tiles either side, a clear line) it shakes, a 60-tick tell with a glint and the tell cue, then drops at the max fall
 * speed: 1 heart on a hit, pogo-able (a down-strike bounces Nil and it can't hurt him for a beat), and it shatters on
 * landing. 4 s after it shatters it regrows in place (a visible regrow), armed again. Never dies (a hit returns 0).
 * Answer: keep moving under a row; a missed pogo row retries once it regrows. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const bio = CLUBS.ramps['biolume']!;

/** BIOME_KIT §4 numbers plus the stream's ≥ 54-tick tell (ticks, tiles, tiles/s). The code owns them from here on. */
export const STALACTITE = {
  /** How far below its tip Nil may be and still wake it. */
  senseDown: 10,
  /** How far either side of it (centre to centre); a placement's `reach` prop overrides (5♣'s rows wake ahead of Nil). */
  reach: 1,
  /** The shake (BIOME_KIT: 0.4 s; the stream's attack rule: ≥ 54 ticks with a glint). */
  shake: 60,
  fallSpeed: ACTORS.maxFall,
  damage: 1,
  /** After a down-strike or pogo it can't hurt Nil for this long (he bounces off, not into it). */
  pogoGrace: 20,
  /** The shatter clip's length on the floor before it vanishes. */
  shatter: 30,
  /** From the shatter to the regrow (BIOME_KIT: 4 s). */
  regrowAfter: secs(4),
  /** The regrow clip: the crystal grows back down from the ceiling. */
  regrow: 48,
  /** A fall that never lands (out of the map) ends here. */
  maxFall: secs(3),
} as const;

/** The live box while falling: the crystal's lower half (px, from its tip). */
const FALL_BOX: PxBox = { x: -4, y: -11, w: 8, h: 11 };

export type StalactiteStage = 'hang' | 'shake' | 'fall' | 'shatter' | 'gone' | 'regrow';

export interface StalactiteState {
  stage: StalactiteStage;
  /** Ticks in this stage (`gone` keeps counting from the shatter). */
  t: number;
  homeX: number;
  homeY: number;
  reach: number;
  grace: number;
}

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
const propsOf = (self: object): Readonly<Record<string, unknown>> => ('props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {});

const beneath = (self: Actor<StalactiteState>, ctx: ActorContext): boolean => {
  const p = ctx.player;
  const below = p.y - self.y;
  return Math.abs(p.x - self.x) <= self.state.reach && below >= 0 && below <= STALACTITE.senseDown && ctx.sightClear(self.x, self.y - 0.1, p.x, p.y - 0.5);
};

const enter = (self: Actor<StalactiteState>, stage: StalactiteStage): void => {
  self.state.stage = stage;
  self.state.t = 0;
};

export const STALACTITE_BRAIN: EnemyBrain<StalactiteState> = {
  init(self, ctx) {
    // Seat its top against the nearest solid above (the placement's cell sits right under it; a little slack).
    const tx = Math.floor(self.x);
    let top = Math.ceil(self.y - 1e-6) - 1;
    for (let k = 0; k < 3 && !ctx.solid(tx, top - 1); k++) top--;
    self.y = top + 1;
    self.gravity = 0;
    const r = propsOf(self)['reach'];
    return { stage: 'hang', t: 0, homeX: self.x, homeY: self.y, reach: typeof r === 'number' && r > 0 ? r : STALACTITE.reach, grace: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    s.t++;
    if (s.grace > 0) s.grace--;
    self.vx = 0;
    switch (s.stage) {
      case 'hang':
        self.gravity = 0;
        self.vy = 0;
        self.anim = 'idle';
        if (beneath(self, ctx)) {
          enter(self, 'shake');
          self.anim = 'windup';
          ctx.emit({ kind: 'glint', actor: self.uid });
          ctx.emit({ kind: 'cue', id: 'enemy.stalactite.tell', x: self.x, y: self.y });
        }
        return;
      case 'shake':
        self.vy = 0;
        self.anim = 'windup';
        if (s.t >= STALACTITE.shake) {
          enter(self, 'fall');
          ctx.emit({ kind: 'cue', id: 'enemy.stalactite.attack', x: self.x, y: self.y });
          self.gravity = 1;
          self.vy = STALACTITE.fallSpeed;
          self.anim = 'attack';
        }
        return;
      case 'fall':
        if ((s.t > 1 && self.onGround) || s.t > STALACTITE.maxFall) {
          enter(self, 'shatter');
          self.gravity = 0;
          self.vy = 0;
          self.anim = 'shatter';
          ctx.emit({ kind: 'cue', id: 'enemy.stalactite.impact', x: self.x, y: self.y });
          ctx.emit({ kind: 'shake', trauma: 0.12 });
          ctx.emit({ kind: 'light', x: self.x, y: self.y - 0.3, radius: 1.5, ticks: 30, color: bio[0]! });
          return;
        }
        self.gravity = 1;
        self.vy = STALACTITE.fallSpeed;
        self.anim = 'attack';
        if (s.grace === 0) ctx.attackBox(self as Actor<unknown>, FALL_BOX, STALACTITE.damage);
        return;
      case 'shatter':
        self.vy = 0;
        self.anim = 'shatter';
        if (s.t >= STALACTITE.shatter) {
          // Back to its root, unseen, until it regrows (`t` keeps counting from the shatter).
          s.stage = 'gone';
          self.x = s.homeX;
          self.y = s.homeY;
          self.anim = 'gone';
        }
        return;
      case 'gone':
        self.vy = 0;
        self.anim = 'gone';
        if (s.t >= STALACTITE.regrowAfter) {
          enter(self, 'regrow');
          self.anim = 'regrow';
          ctx.emit({ kind: 'cue', id: 'enemy.stalactite.regrow', x: self.x, y: self.y });
        }
        return;
      case 'regrow':
        self.vy = 0;
        self.anim = 'regrow';
        if (s.t >= STALACTITE.regrow) {
          enter(self, 'hang');
          self.anim = 'idle';
        }
        return;
    }
  },
  onHit(self, hit) {
    // Stone and crystal: blows glance off. A down-strike on a falling one is a pogo, so it spares Nil for a beat.
    if (self.state.stage === 'fall' && (hit.source === 'pogo' || hit.dir === 'down')) self.state.grace = STALACTITE.pogoGrace;
    return 0;
  },
};

export const STALACTITE_DEF: EnemyDef<StalactiteState> = {
  id: 'stalactite',
  name: 'Stalactite',
  suit: 'C',
  role: 'hazard',
  size: 'S',
  hp: 1,
  contactDamage: 0,
  gold: 0,
  hitbox: { x: -4, y: -16, w: 8, h: 16 },
  knockback: 0,
  pogo: true,
  threat: 0,
  brain: STALACTITE_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-stalactite.grid.ts` (16×16, its tip on the bottom row, hung from the top row). idle =
    // hang, windup = shake, attack = fall; `shatter` / `gone` (blank) / `regrow` are its own clips. move and hurt alias
    // the hang; death (never used: it doesn't die) aliases the shatter.
    sheet: 'clubs-stalactite',
    anims: {
      idle: { frames: 2, fps: 2 },
      move: { frames: 1, fps: 1 },
      windup: { frames: 2, fps: 20 },
      attack: { frames: 1, fps: 1 },
      hurt: { frames: 1, fps: 1 },
      death: { frames: 4, fps: 10, loop: false },
      shatter: { frames: 4, fps: 10, loop: false },
      gone: { frames: 1, fps: 1 },
      regrow: { frames: 4, fps: 10, loop: false },
    },
    // A faint cyan point at its root and a small pool on the crystal, so it reads in the dark (§12.7); both stay on
    // while it is gone, marking where it will regrow (Request #6 would let the pool go out).
    glow: { color: bio[0]!, radius: 1 },
    light: { color: bio[0]!, radius: 1.25 },
  },
};
