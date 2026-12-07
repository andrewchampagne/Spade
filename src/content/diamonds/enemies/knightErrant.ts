/**
 * Knight-Errant (`knight-errant`, ♦ elite, the last opponent of 10♦'s Champion's List; DESIGN_BIBLE §13.1, §13.4,
 * BIOME_KIT §5, the `boss-design` skill): a wandering champion (a man, bare-headed under a gold circlet, P3-DI-T28) in plate, a crimson surcoat with a gold
 * lozenge, a torn crimson half-cape, a heater shield and an arming sword. One look (the Elite stays unique). Contact 1.
 *
 * He stands guard until Nil comes within 16 tiles in sight (the Weald's band, T27: `warband.ts`; every move claims a
 * warband token by right, so his escorts hold off while he strikes), then fights in cycles: a ~0.6 s idle (he faces Nil and
 * walks in to sword's reach), then a move. Every third move is the signature, **Oath Charge**; the others are a
 * seeded weighted pick that never repeats the last move (the combo only within reach). Hits never stop his windups
 * (an elite's poise: knockback 0). Every attack opens with a `glint` event and the `.tell` cue on the same tick.
 *   1. **3-hit combo** (0.5 s windup: the sword drawn back low behind him, glint) → three quick slashes, a small
 *      step into each (rising cut, cross cut, overhead): 1 heart each. Then a 0.6 s punish (the sword's tip down).
 *      Answer: back off a step during the windup, or jump the overhead; punish the recovery.
 *   2. **Parry stance** (the 0.45 s blue flash *is* the tell: a glint, the tell cue and a blue-steel frame): a hit
 *      that lands in the stance is parried (0 damage, a clang, a second glint on the blade) and answered with a
 *      riposte thrust (1 heart). Fair read: the riposte never fires before the stance's 54th tick (54 ticks after the
 *      glint and tell) and never sooner than 0.2 s after the parry's clang. Unanswered, the stance ends and he is
 *      open 0.6 s. Answer: don't swing into the blue; wait it out, then punish.
 *   3. **Shield charge** (0.6 s windup: shield braced, its boss glints) → a shield-first dash along the ground,
 *      10 tiles/s for at most 7 tiles: **heavy** (2 hearts, §13.1 "heavies deal 2") and a 2-tile shove. A wall stops
 *      it with a 1 s stagger (the punish); otherwise he halts 0.6 s. Never off a ledge. Answer: jump him, or bait it
 *      into a wall.
 *   4. **Oath Charge** (signature, every third move): three dashing thrusts, each after its own 0.45 s (54-tick)
 *      glint and tell, re-aimed at Nil each time: 14 tiles/s for at most 4.5 tiles, 1 heart. A wall or a ledge ends a
 *      dash early. After the third he kneels 1.2 s (the long punish). Answer: jump each thrust; punish the kneel.
 * Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, HitInfo, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, faceNil, ledgeAhead, newAwareness, sense, wallAhead, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, FEEL, secs } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { claim, release, WEALD } from './warband.ts';

export type KnightMove = 'combo' | 'parry' | 'shield' | 'oath';
export const KNIGHT_MOVES: readonly KnightMove[] = ['combo', 'parry', 'shield', 'oath'];

/** §13.4's row and BIOME_KIT §5 (ticks, tiles, tiles/s); the code owns them from here on. */
export const KNIGHT_ERRANT = {
  /** Elites are aware within 16 tiles in the Weald (§13.1's 14, widened: `WEALD`); his eye is in the helm (tiles over the feet). */
  aware: WEALD.awareElite,
  eye: 3,
  /** The idle between moves (the skill's ~1 s), and how long he may keep walking in before he picks anyway. */
  idle: secs(0.6),
  idleMax: secs(1.1),
  /** Walking in (tiles/s), until Nil's centre is this near (tiles); home again (guard) when he loses interest. */
  walk: 2.6,
  near: 2.2,
  /** On noticing Nil he squares up this long before the first cycle. */
  notice: secs(0.3),
  /** Every n-th move is the Oath Charge. */
  signatureEvery: 3,
  /** Weights for the seeded pick (no immediate repeats; the combo only with Nil within `comboReach`). */
  weights: { combo: 3, parry: 2, shield: 3 } as Readonly<Record<'combo' | 'parry' | 'shield', number>>,
  comboReach: 4.5,
  /** He re-aims (faces Nil) through this fraction of a windup, then commits. */
  aimFraction: 0.75,
  combo: {
    /** §13.4: "3-hit combo (0.5 s)". */
    windup: secs(0.5),
    /** Each slash's live ticks and the wind-back before the next. */
    active: 10,
    gap: 16,
    /** A step into each slash (tiles/s, its first ticks). */
    step: 3,
    stepTicks: 8,
    recover: secs(0.45),
    hearts: 1,
    /** Rising cut, cross cut (px, facing right, from the feet), then the overhead (taller, from above the helm). */
    boxes: [
      { x: 4, y: -46, w: 40, h: 40 },
      { x: 4, y: -40, w: 42, h: 34 },
      { x: 2, y: -60, w: 44, h: 60 },
    ] as readonly PxBox[],
  },
  parry: {
    /** §13.4: "parry stance (0.45 s blue flash)": the stance is the tell. */
    stance: secs(0.45),
    /** The riposte waits at least this long after the parry's clang (and never fires before the stance's end). */
    minDelay: 24,
    active: 12,
    step: 4,
    stepTicks: 10,
    recover: secs(0.3),
    /** Unanswered: open (the punish). */
    open: secs(0.5),
    hearts: 1,
    /** The riposte thrust: low and long, at Nil's chest (a crouch ducks the blade, not the lunge). */
    box: { x: 6, y: -24, w: 46, h: 12 } as PxBox,
  },
  shield: {
    /** §13.4: "shield charge (0.6 s)". */
    windup: secs(0.6),
    speed: 10,
    reach: 7,
    hearts: 2,
    /** Shield-first, body-high (px, facing right). */
    box: { x: 8, y: -52, w: 18, h: 52 } as PxBox,
    shove: { tiles: 2, ticks: secs(0.25) },
    /** A wall: the stagger (the punish); the open ground: the halt. */
    reel: secs(1.0),
    halt: secs(0.45),
    shake: 0.3,
  },
  /**
   * Presentational (P3-DI-T28): the windup ticks on which the view's glint frame shows (each clip's last; the def's
   * fps), when the brain emits the glint's sparkle there; dust every `dustEvery` ticks of the shield charge.
   */
  glintAt: { combo: 55, shield: 67, oath: 50 },
  dustEvery: 10,
  oath: {
    /** §13.4: "three dashing thrusts, each after a 0.45 s glint". */
    thrusts: 3,
    windup: secs(0.45),
    speed: 14,
    reach: 4.5,
    hearts: 1,
    box: { x: 6, y: -26, w: 44, h: 14 } as PxBox,
    /** The beat between a dash's end and the next glint, and the kneel after the third. */
    beat: 10,
    recover: secs(0.9),
    shake: 0.2,
  },
} as const;

const K = KNIGHT_ERRANT;
const HALF_W = 14 / 16;
const CUE = 'enemy.knight-errant';

export type KnightStage =
  | 'guard' | 'idle'
  | 'comboWindup' | 'slash' | 'comboRecover'
  | 'stance' | 'riposte' | 'riposteRecover' | 'open'
  | 'shieldWindup' | 'charge' | 'reel' | 'halt'
  | 'oathWindup' | 'thrust' | 'oathBeat' | 'kneel';

export interface KnightState {
  mem: Awareness;
  stage: KnightStage;
  /** Ticks in the stage. */
  t: number;
  /** Moves started (the signature is every third). */
  cycle: number;
  last: KnightMove | null;
  /** The slash (0–2) or the thrust (0–2) in progress. */
  n: number;
  /** A dash's direction and the tiles it has run. */
  dir: 1 | -1;
  run: number;
  /** The stance's parry tick (−1: nothing parried yet). */
  parriedAt: number;
  /** The shove already landed in this charge. */
  shoved: boolean;
  homeX: number;
}

function enter(s: KnightState, stage: KnightStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Each windup's clip, set on its first tick (so the view's glint frame lands on `glintAt`). */
const TELL_ANIM: Partial<Record<KnightStage, string>> = { comboWindup: 'windup', stance: 'parry', shieldWindup: 'brace', oathWindup: 'oath' };

/** A presentational effect at his feet (`fx/knightErrant.view.ts`). */
const fx = (self: Actor<KnightState>, ctx: ActorContext, what: string): void =>
  ctx.emit({ kind: 'vfx', id: `diamonds.knight.${what}`, x: self.x, y: self.y, dir: self.facing });

/** A windup starts: the glint and the tell on the same tick (BIOME_KIT §5). */
function tell(self: Actor<KnightState>, ctx: ActorContext, stage: KnightStage): void {
  enter(self.state, stage);
  self.vx = 0;
  self.anim = TELL_ANIM[stage] ?? self.anim;
  ctx.emit({ kind: 'glint', actor: self.uid });
  ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 2 });
}

const attackCue = (self: Actor<KnightState>, ctx: ActorContext): void =>
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x + self.facing, y: self.y - 1.5 });

/** Is Nil's standing hurtbox inside `box` (px, relative to the actor)? */
function nilInBox(self: Actor<unknown>, ctx: ActorContext, box: PxBox): boolean {
  const p = ctx.player;
  const x0 = self.facing > 0 ? self.x + box.x / 16 : self.x - (box.x + box.w) / 16;
  const y0 = self.y + box.y / 16;
  return p.x + FEEL.hitboxW / 2 > x0 && p.x - FEEL.hitboxW / 2 < x0 + box.w / 16 && p.y > y0 && p.y - FEEL.hitboxH < y0 + box.h / 16;
}

/** The next move: the Oath every third, else a seeded weighted pick, never the last move, the combo only in reach. */
export function chooseMove(s: KnightState, ctx: ActorContext, dist: number): KnightMove {
  s.cycle++;
  if (s.cycle % K.signatureEvery === 0) return 'oath';
  const options = (['combo', 'parry', 'shield'] as const).filter((m) => m !== s.last && (m !== 'combo' || dist <= K.comboReach));
  const total = options.reduce((a, m) => a + K.weights[m], 0);
  let roll = ctx.rng.next() * total;
  for (const m of options) {
    roll -= K.weights[m];
    if (roll < 0) return m;
  }
  return options[options.length - 1]!;
}

function start(self: Actor<KnightState>, ctx: ActorContext, move: KnightMove): void {
  const s = self.state;
  s.last = move;
  s.n = 0;
  // The Elite strikes by right; the token makes his escorts wait their turn (the move's length, roughly).
  claim(self, ctx, 'melee', move === 'oath' ? 300 : 150, true);
  faceNil(self, ctx);
  if (move === 'combo') tell(self, ctx, 'comboWindup');
  else if (move === 'parry') {
    tell(self, ctx, 'stance');
    s.parriedAt = -1;
  } else if (move === 'shield') tell(self, ctx, 'shieldWindup');
  else tell(self, ctx, 'oathWindup');
}

/** A step forward this tick (tiles/s), only where he may step (no walls, no ledges). */
function stepIn(self: Actor<KnightState>, ctx: ActorContext, speed: number): void {
  self.vx = canStep(self, ctx, HALF_W, self.facing) ? self.facing * speed : 0;
}

/** One tick of a dash along `s.dir`: 'go', or what ends it: a wall ('wall'), a ledge or its reach ('end'). */
function dash(self: Actor<KnightState>, ctx: ActorContext, speed: number, reach: number): 'go' | 'wall' | 'end' {
  const s = self.state;
  self.facing = s.dir;
  if (wallAhead(self, ctx, HALF_W, s.dir)) return 'wall';
  if (s.run >= reach || (self.onGround && ledgeAhead(self, ctx, HALF_W, s.dir))) return 'end';
  self.vx = s.dir * speed;
  s.run += speed / 120;
  return 'go';
}

function impact(self: Actor<KnightState>, ctx: ActorContext, trauma: number): void {
  const x = self.x + self.facing * (HALF_W + 0.3);
  ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x, y: self.y - 1.5 });
  ctx.emit({ kind: 'vfx', id: 'hit.clang', x, y: self.y - 1.5, dir: self.facing });
  ctx.emit({ kind: 'shake', trauma });
}

export const KNIGHT_ERRANT_BRAIN: EnemyBrain<KnightState> = {
  init(self) {
    return { mem: newAwareness(), stage: 'guard', t: 0, cycle: 0, last: null, n: 0, dir: 1, run: 0, parriedAt: -1, shoved: false, homeX: self.x };
  },
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, K.aware, K.eye);
    s.t++;
    switch (s.stage) {
      case 'guard': {
        // Not yet aware (or lost interest): back to his post, then stand guard.
        const home = s.homeX - self.x;
        if (Math.abs(home) > 0.3) {
          self.facing = home > 0 ? 1 : -1;
          stepIn(self, ctx, K.walk);
        } else self.vx = 0;
        self.anim = self.vx !== 0 ? 'move' : 'idle';
        if (aware && !wasAware) {
          enter(s, 'idle');
          s.t = K.idle - K.notice;
        }
        return;
      }
      case 'idle': {
        if (!aware) {
          enter(s, 'guard');
          return;
        }
        faceNil(self, ctx);
        const dist = Math.abs(dxToNil(self, ctx));
        if (dist > K.near) stepIn(self, ctx, K.walk);
        else self.vx = 0;
        self.anim = self.vx !== 0 ? 'move' : 'idle';
        const ready = s.t >= K.idle && (dist <= K.comboReach || s.t >= K.idleMax);
        if (ready && self.onGround) start(self, ctx, chooseMove(s, ctx, dist));
        return;
      }
      // 1. The combo.
      case 'comboWindup': {
        self.vx = 0;
        if (s.t < K.combo.windup * K.aimFraction) faceNil(self, ctx);
        self.anim = 'windup';
        if (s.t === K.glintAt.combo) fx(self, ctx, 'glint.combo');
        if (s.t >= K.combo.windup) {
          enter(s, 'slash');
          s.n = 0;
          attackCue(self, ctx);
          fx(self, ctx, 'slash1');
        }
        return;
      }
      case 'slash': {
        const live = s.t <= K.combo.active;
        if (s.t <= K.combo.stepTicks) stepIn(self, ctx, K.combo.step);
        else self.vx = 0;
        if (live) ctx.attackBox(self, K.combo.boxes[s.n]!, K.combo.hearts);
        self.anim = live || s.n === 2 ? (['slash1', 'slash2', 'slash3'] as const)[s.n]! : s.n === 0 ? 'slashBack' : 'slashBack2';
        if (s.t >= K.combo.active + (s.n < 2 ? K.combo.gap : 0)) {
          if (s.n < 2) {
            s.n++;
            s.t = 0;
            attackCue(self, ctx);
            fx(self, ctx, `slash${s.n + 1}`);
          } else enter(s, 'comboRecover');
        }
        return;
      }
      case 'comboRecover':
        self.vx = 0;
        self.anim = 'recover';
        if (s.t >= K.combo.recover) enter(s, 'idle');
        return;
      // 2. The parry stance and its riposte.
      case 'stance': {
        self.vx = 0;
        self.anim = s.parriedAt >= 0 ? 'parried' : 'parry';
        if (s.parriedAt >= 0) {
          if (s.t >= Math.max(K.parry.stance, s.parriedAt + K.parry.minDelay)) {
            faceNil(self, ctx);
            enter(s, 'riposte');
            attackCue(self, ctx);
            fx(self, ctx, 'thrust');
          }
        } else if (s.t >= K.parry.stance) enter(s, 'open');
        return;
      }
      case 'riposte':
        if (s.t <= K.parry.stepTicks) stepIn(self, ctx, K.parry.step);
        else self.vx = 0;
        ctx.attackBox(self, K.parry.box, K.parry.hearts);
        self.anim = 'thrust';
        if (s.t >= K.parry.active) enter(s, 'riposteRecover');
        return;
      case 'riposteRecover':
      case 'open':
        self.vx = 0;
        self.anim = 'recover';
        if (s.t >= (s.stage === 'open' ? K.parry.open : K.parry.recover)) enter(s, 'idle');
        return;
      // 3. The shield charge.
      case 'shieldWindup': {
        self.vx = 0;
        if (s.t < K.shield.windup * K.aimFraction) faceNil(self, ctx);
        self.anim = 'brace';
        if (s.t === K.glintAt.shield) fx(self, ctx, 'glint.shield');
        if (s.t >= K.shield.windup) {
          enter(s, 'charge');
          s.dir = self.facing;
          s.run = 0;
          s.shoved = false;
          attackCue(self, ctx);
          fx(self, ctx, 'charge');
        }
        return;
      }
      case 'charge': {
        const d = dash(self, ctx, K.shield.speed, K.shield.reach);
        if (d !== 'go') {
          self.vx = 0;
          if (d === 'wall') {
            impact(self, ctx, K.shield.shake);
            enter(s, 'reel');
          } else enter(s, 'halt');
          return;
        }
        ctx.attackBox(self, K.shield.box, K.shield.hearts);
        if (!s.shoved && nilInBox(self, ctx, K.shield.box)) {
          s.shoved = true;
          ctx.push((s.dir * K.shield.shove.tiles) / (K.shield.shove.ticks / 120), 0, K.shield.shove.ticks);
        }
        self.anim = 'charge';
        if (s.t % K.dustEvery === 0) fx(self, ctx, 'dust');
        return;
      }
      case 'reel':
      case 'halt':
        self.vx = 0;
        self.anim = s.stage === 'reel' ? 'reel' : 'recover';
        if (s.t >= (s.stage === 'reel' ? K.shield.reel : K.shield.halt)) enter(s, 'idle');
        return;
      // 4. The Oath Charge: three thrusts, each with its own glint and tell, re-aimed.
      case 'oathWindup': {
        self.vx = 0;
        if (s.t < K.oath.windup * K.aimFraction) faceNil(self, ctx);
        self.anim = 'oath';
        if (s.t === K.glintAt.oath) fx(self, ctx, 'glint.oath');
        if (s.t >= K.oath.windup) {
          enter(s, 'thrust');
          s.dir = self.facing;
          s.run = 0;
          attackCue(self, ctx);
          fx(self, ctx, 'thrust');
        }
        return;
      }
      case 'thrust': {
        const d = dash(self, ctx, K.oath.speed, K.oath.reach);
        if (d !== 'go') {
          self.vx = 0;
          if (d === 'wall') impact(self, ctx, K.oath.shake);
          s.n++;
          enter(s, s.n < K.oath.thrusts ? 'oathBeat' : 'kneel');
          if (s.n >= K.oath.thrusts) fx(self, ctx, 'kneel');
          return;
        }
        ctx.attackBox(self, K.oath.box, K.oath.hearts);
        self.anim = 'thrust';
        return;
      }
      case 'oathBeat':
        self.vx = 0;
        self.anim = 'thrust';
        if (s.t >= K.oath.beat) tell(self, ctx, 'oathWindup');
        return;
      case 'kneel':
        self.vx = 0;
        self.anim = 'kneel';
        if (s.t >= K.oath.recover) enter(s, 'idle');
        return;
    }
  },
  onDeath(self, ctx) {
    release(self, ctx);
  },
  onHit(self, hit: HitInfo, ctx) {
    const s = self.state;
    // The parry: the stance turns every blow but a hazard's or a boon's; the first parry earns the riposte.
    if (s.stage === 'stance' && hit.source !== 'hazard' && hit.source !== 'ability') {
      const x = self.x + self.facing * 0.8;
      ctx.emit({ kind: 'cue', id: `${CUE}.parry`, x, y: self.y - 2 });
      ctx.emit({ kind: 'vfx', id: 'hit.clang', x, y: self.y - 2, dir: self.facing });
      if (s.parriedAt < 0) {
        s.parriedAt = s.t;
        // The blade flashes: the riposte's own glint.
        ctx.emit({ kind: 'glint', actor: self.uid });
      }
      return 0;
    }
    return hit.damage;
  },
};

export const KNIGHT_ERRANT_DEF: EnemyDef<KnightState> = {
  id: 'knight-errant',
  name: 'Knight-Errant',
  suit: 'D',
  role: 'elite',
  size: 'L',
  hp: ACTORS.hp.elite,
  contactDamage: 1,
  /** §11: kills pay 1, Elites 3. */
  gold: 3,
  hitbox: { x: -14, y: -52, w: 28, h: 52 },
  knockback: 0,
  pogo: true,
  threat: 8,
  brain: KNIGHT_ERRANT_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-knight-errant.grid.ts` (P3-DI-T28, on the animation kit): 112×68 frames, the soles
    // on the bottom row, the body's centre on column 44 (12 px behind the frame's centre: the room in front is the
    // sword's and the thrusts'). The rates fit the brain (120 Hz): the windups' glint frames show from `glintAt` (the
    // draw's 6 frames over its 60 ticks, the brace's over 72, the Oath's over 54); each slash's 3 frames within its 10
    // live ticks, the wind-backs' within the 16 between; the thrust's within the riposte's 12; recover's 5 within the
    // shortest of its stages (36); reel's within 120, the kneel's within 108, death's within 40.
    sheet: 'diamonds-knight-errant',
    origin: { x: 12, y: 0 },
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 21 },
      windup: { frames: 6, fps: 11, loop: false },
      attack: { frames: 3, fps: 30, loop: false },
      slash1: { frames: 3, fps: 30, loop: false },
      slash2: { frames: 3, fps: 30, loop: false },
      slash3: { frames: 3, fps: 30, loop: false },
      slashBack: { frames: 3, fps: 18, loop: false },
      slashBack2: { frames: 3, fps: 18, loop: false },
      parry: { frames: 4, fps: 10 },
      parried: { frames: 2, fps: 12, loop: false },
      thrust: { frames: 3, fps: 30, loop: false },
      brace: { frames: 6, fps: 9, loop: false },
      charge: { frames: 6, fps: 16 },
      reel: { frames: 6, fps: 6, loop: false },
      oath: { frames: 6, fps: 12, loop: false },
      recover: { frames: 5, fps: 14, loop: false },
      kneel: { frames: 4, fps: 8, loop: false },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    // The sword's edge and the circlet catch the torchlight (§12.7 accent).
    glow: { color: DIAMONDS.ramps['steel']![4]!, radius: 1 },
  },
};
