/**
 * Chamber 1: the Void Bishop, Prelate of the Hollow Choir, and his trial (a Jack's format; the user, 2026-12-11:
 * "each of the first 3 chambers are the similar format as jack queen king"). Pure.
 *
 * The court Jacks' trials are swarms kept by a Trial Seal; the Void's first chamber is the same shape, its keeper a
 * Void boss (DESIGN_BIBLE §15.1: 900 HP fixed, a modest bar, a win heals 3 hearts):
 *  - He floats over the ring's centre, warded: every hit rings off (blocked). His bar is the trial's progress: full while
 *    he waits, draining with each kill against the choir's total (`CHOIR_TOTAL`), never below a sliver until it is won.
 *  - The trial: step into the ring and the Hollow Choir sings the four suits back, wave by wave (`CHOIR`), a toast
 *    naming each. He knows it began and ended from the watch gate (`TRIAL.gate`), the ring's own lock: shut = running,
 *    open again = won (failsafes: a kill starts it; every kill counted for 2 s wins it).
 *  - While it runs he is no mere seal: every other cycle he calls down **Pillars of Judgment** (§15.1): three columns
 *    marked at Nil and 3.5 tiles either side glow 0.8 s, then beams of light fall to the first ground below (stand
 *    between them, or under a perch). The other cycles are a harmless chant.
 *  - Won: the ward breaks; he sinks to just above the floor and waits, kneeling, at 1 HP. One strike ends him.
 * Deterministic: no randomness at all.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef, CueDef, CueLayer, HitInfo, PxBox } from '../../schema/index.ts';
import { faceNil } from '../../sim/level/actorsKit.ts';
import { BOSS } from '../../sim/tuning.ts';
import { beat } from './beat.ts';
import { CHOIR, CHOIR_TOTAL, clampX, FLOOR_Y, TRIAL_GRID } from './chambers.ts';
import { worldBox } from './hazards.ts';
import { CEILING } from './spec.ts';

/** The Bishop's numbers (ticks at 120 Hz, tiles, tiles/s, px). The code owns them; progress/P3-VOID.md logs changes. */
export const BISHOP = {
  /** The body under the mitre (the 96×112 sheet: about 40 px wide, 92 tall over the anchor; the smoke hem left out). */
  hitbox: { x: -20, y: -92, w: 40, h: 88 } as PxBox,
  gap: 150,
  chant: { windup: 54, active: 12, recover: 30 },
  /** Three columns: on Nil and `spread` either side, `half` tiles wide each side of the centre; the beams fall at active 0. */
  pillars: { windup: 96, active: 30, recover: 72, spread: 3.5, half: 0.75, damage: 1, fade: 18 },
  /** His float: approach rate (1/s), top speed (tiles/s) toward his post; the sink once won; the bob (tiles, Hz). */
  rate: 2.4,
  speed: 4,
  fall: 9,
  bob: { amp: 0.3, hz: 0.35 },
  barFloor: 0.04,
  failsafe: 240,
  /** The begin clip's length (10 frames at 12 fps). */
  begin: 100,
} as const;

/** A pillar column: centre x, the beam's top and the ground row it falls to (full-grid tiles). */
export interface Pillar {
  x: number;
  top: number;
  bottom: number;
}

export type TrialStage = 'wait' | 'trial' | 'won';

export interface BishopState {
  /** The run's kills when he was born; the choir's spawns in all. */
  k0: number;
  total: number;
  stage: TrialStage;
  /** Ticks in this stage; ticks alive (the bob). */
  t: number;
  life: number;
  /** Ticks every kill has been counted (the failsafe's clock). */
  held: number;
  /** The watch gate has been seen shut. */
  shut: boolean;
  /** Waves sung to the end. */
  wave: number;
  /** The Pillars of Judgment in play (the view draws their marks and beams from these). */
  cols: Pillar[];
  /** 'mark' while they glow, 'beam' while they burn, 'fade' after; the ticks in it. */
  pillars: 'none' | 'mark' | 'beam' | 'fade';
  pt: number;
  /** The last move (he alternates the pillars with the chant). */
  last: string;
}

const ATTACKS: Record<string, AttackDef> = {
  chant: { id: 'chant', weight: 1, windup: BISHOP.chant.windup, active: BISHOP.chant.active, recover: BISHOP.chant.recover, damage: 0 },
  pillars: { id: 'pillars', weight: 1, windup: BISHOP.pillars.windup, active: BISHOP.pillars.active, recover: BISHOP.pillars.recover, damage: BISHOP.pillars.damage },
};

/** The four suits the choir sings, in wave order. */
const SUNG = ['the Lanternroot', 'the Pale Firmament', 'the Crimson Weald', 'the Heartwood'] as const;
/** Kills that end each wave. */
const ENDS: readonly number[] = CHOIR.reduce<number[]>((acc, w) => [...acc, (acc[acc.length - 1] ?? 0) + w.length], []);

type Self = Actor<BishopState>;

const vfx = (ctx: ActorContext, id: string, x: number, y: number, dir = 1): void => ctx.emit({ kind: 'vfx', id: `void.bishop.${id}`, x, y, dir });
const cue = (ctx: ActorContext, id: string, x: number, y: number): void => ctx.emit({ kind: 'cue', id: `boss.v-bishop.${id}`, x, y });
/** Where his light gathers (the mask, about 5 tiles over the anchor). */
const maskY = (self: Self): number => self.y - 5;

/** Kills since he was born, clamped to the choir. */
const killed = (s: BishopState, ctx: ActorContext): number => Math.max(0, Math.min(s.total, ctx.run.stats.kills - s.k0));

function enter(s: BishopState, stage: TrialStage): void {
  s.stage = stage;
  s.t = 0;
}

function clearPillars(s: BishopState): void {
  s.cols = [];
  s.pillars = 'none';
  s.pt = 0;
}

/** Every tick in every stage: the watch gate, the waves, the bar, the float. */
function watch(self: Self, ctx: ActorContext): void {
  const s = self.state;
  s.life++;
  s.t++;
  if (s.pillars !== 'none') s.pt++;
  if (s.pillars === 'fade' && s.pt >= BISHOP.pillars.fade) clearPillars(s);
  // A flyer that still collides (gravity 0 drops him through the one-ways; free flight would round slow drifts away).
  self.gravity = 0;
  const shut = ctx.solid(TRIAL_GRID.gate.x, TRIAL_GRID.gate.y);
  if (shut) s.shut = true;
  const k = killed(s, ctx);
  if (s.stage === 'wait' && (shut || k > 0)) {
    enter(s, 'trial');
    beat(ctx, 'begin', self.x, maskY(self), 1.2);
    ctx.emit({ kind: 'toast', text: `The Hollow Choir sings ${SUNG[0]}` });
    cue(ctx, 'begin', self.x, maskY(self));
    vfx(ctx, 'begin', self.x, maskY(self));
  }
  if (s.stage === 'trial') {
    const w = ENDS.filter((e) => k >= e).length;
    if (w > s.wave) {
      s.wave = w;
      if (w < SUNG.length) {
        ctx.emit({ kind: 'toast', text: `The Hollow Choir sings ${SUNG[w]}` });
        cue(ctx, 'wave', self.x, maskY(self));
        vfx(ctx, 'wave', self.x, maskY(self), w);
      }
    }
    s.held = k >= s.total ? s.held + 1 : 0;
    if ((s.shut && !shut) || s.held >= BISHOP.failsafe) {
      enter(s, 'won');
      clearPillars(s);
      beat(ctx, 'won', self.x, maskY(self), 2);
      ctx.emit({ kind: 'toast', text: 'The choir is silent: strike the Bishop' });
      cue(ctx, 'won', self.x, maskY(self));
      vfx(ctx, 'won', self.x, maskY(self));
      ctx.emit({ kind: 'light', x: self.x, y: maskY(self), radius: 9, ticks: 90, color: '#fff1c9' });
    }
  }
  // The bar: full while he waits, draining by kills while the choir sings, one strike's worth once won.
  if (s.stage === 'won') self.hp = 1;
  else {
    const left = s.stage === 'wait' ? 1 : Math.max(BISHOP.barFloor, 1 - k / Math.max(1, s.total));
    self.hp = Math.max(2, Math.round(self.maxHp * left));
  }
  // The float: his post over the ring's centre (high while he presides, kneeling just above the floor once won).
  const won = s.stage === 'won';
  const postY = FLOOR_Y - (won ? TRIAL_GRID.rest : TRIAL_GRID.watch);
  const bob = Math.sin((s.life / 120) * Math.PI * 2 * BISHOP.bob.hz) * BISHOP.bob.amp * (won ? 0.4 : 1);
  const top = won ? BISHOP.fall : BISHOP.speed;
  const clamp = (v: number): number => Math.max(-top, Math.min(top, v));
  self.vx = clamp((TRIAL_GRID.centerX - self.x) * BISHOP.rate);
  self.vy = clamp((postY + bob - self.y) * BISHOP.rate);
  faceNil(self, ctx, 0.75);
}

/** The resting clip for the stage he is in. */
const rest = (s: BishopState): string => (s.stage === 'won' ? 'fallen' : s.stage === 'trial' && s.t < BISHOP.begin ? 'begin' : 'idle');

/** Marks the three columns: on Nil and `spread` either side, each falling to the first ground under the card's top. */
function lockPillars(self: Self, ctx: ActorContext): void {
  const P = BISHOP.pillars;
  const s = self.state;
  const px = ctx.player.x;
  s.cols = [px - P.spread, px, px + P.spread].map((x) => {
    const cx = clampX(x, 1);
    let r = CEILING;
    while (r < FLOOR_Y && !ctx.ground(Math.floor(cx), r)) r++;
    return { x: cx, top: CEILING, bottom: r };
  });
  s.pillars = 'mark';
  s.pt = 0;
  for (const c of s.cols) vfx(ctx, 'mark', c.x, c.bottom);
  cue(ctx, 'mark', px, ctx.player.y - 1);
}

function pillars(self: Self, stage: 'windup' | 'active' | 'recover', t: number, ctx: ActorContext): void {
  const P = BISHOP.pillars;
  const s = self.state;
  if (stage === 'windup') {
    self.anim = 'cast';
    if (t === 0) {
      lockPillars(self, ctx);
      beat(ctx, 'tell', self.x, maskY(self), 1);
    }
    return;
  }
  if (stage === 'active') {
    self.anim = 'smite';
    if (s.cols.length === 0) return;
    if (t === 0) {
      s.pillars = 'beam';
      s.pt = 0;
      beat(ctx, 'strike', self.x, maskY(self), 1.4);
      ctx.emit({ kind: 'shake', trauma: 0.18 });
      for (const c of s.cols) {
        vfx(ctx, 'pillar', c.x, c.bottom);
        ctx.emit({ kind: 'light', x: c.x, y: c.bottom - 2, radius: 3, ticks: 40, color: '#fff1c9' });
      }
    }
    for (const c of s.cols) ctx.attackBox(self, worldBox(self, c.x - P.half, c.x + P.half, c.top, c.bottom), P.damage);
    return;
  }
  self.anim = rest(s);
  if (t === 0 && s.pillars === 'beam') {
    s.pillars = 'fade';
    s.pt = 0;
  }
}

const BRAIN: BossBrain<BishopState> = {
  init(self, ctx) {
    self.gravity = 0;
    // Born at his post: he presides from the start (the title card shows him floating).
    self.y = FLOOR_Y - TRIAL_GRID.watch;
    beat(ctx, 'init', self.x, self.y);
    return { k0: ctx.run.stats.kills, total: CHOIR_TOTAL, stage: 'wait', t: 0, life: 0, held: 0, shut: false, wave: 0, cols: [], pillars: 'none', pt: 0, last: '' };
  },
  idle(self, ctx) {
    watch(self, ctx);
    self.anim = rest(self.state);
  },
  // The pillars every other cycle while the choir sings; otherwise the chant.
  choose(self) {
    const s = self.state;
    s.last = s.stage === 'trial' && s.last !== 'pillars' ? 'pillars' : 'chant';
    return s.last;
  },
  attack(self, atk, stage, t, ctx) {
    watch(self, ctx);
    const s = self.state;
    if (atk.id === 'pillars' && s.stage === 'trial') {
      pillars(self, stage, t, ctx);
      return;
    }
    // The chant (and a pillar cast the trial's end cut short): a ring of gilt light, harmless.
    if (atk.id === 'pillars') clearPillars(s);
    self.anim = rest(s);
    if (stage === 'active' && t === 0) {
      vfx(ctx, 'chant', self.x, maskY(self), s.stage === 'won' ? 2 : 1);
      ctx.emit({ kind: 'light', x: self.x, y: maskY(self), radius: s.stage === 'won' ? 6 : 4, ticks: 30, color: '#e6b3ff' });
    }
  },
  onHit(self, hit: HitInfo, ctx) {
    if (self.state.stage !== 'won') {
      // Warded: the hit rings off (blocked; the framework plays the clank).
      vfx(ctx, 'ward', self.x, maskY(self), hit.fromX >= self.x ? 1 : -1);
      return 0;
    }
    beat(ctx, 'defeat', self.x, maskY(self), 2);
    return Math.max(1, hit.damage);
  },
};

/** Clips (`assets/void/grids/void-bishop.grid.ts`): the anchor is the bottom-centre of the 96×112 frame. */
export const BISHOP_ANIMS = {
  idle: { frames: 12, fps: 10 },
  begin: { frames: 10, fps: 12, loop: false },
  cast: { frames: 10, fps: 12, loop: false },
  smite: { frames: 6, fps: 14, loop: false },
  fallen: { frames: 12, fps: 10 },
  death: { frames: 8, fps: 10, loop: false },
} as const;

export const BISHOP_DEF: BossDef<BishopState> = {
  id: 'v-bishop',
  name: 'The Void Bishop',
  kind: 'void',
  hp: BOSS.hp['v-bishop'] ?? 900,
  bar: 'modest',
  phases: [{ at: 1, attacks: ['chant', 'pillars'] }],
  attacks: ATTACKS,
  // Only his pillars hurt: the choir does the fighting.
  contactDamage: 0,
  hitbox: BISHOP.hitbox,
  gold: 0,
  heal: 3,
  gap: BISHOP.gap,
  brain: BRAIN,
  view: {
    sheet: 'void-bishop',
    anims: BISHOP_ANIMS,
    glow: { color: '#e6b3ff', radius: 3, flicker: true },
    light: { color: '#fff1c9', radius: 5, flicker: true },
    rim: '#fff1c9',
  },
};

// ---- Cues (`boss.v-bishop.*`): a low choir for the chant, a bell for the marks, a thunder of light for the pillars.
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
/** The choir's root (Hz): a low G. */
const R = 98;

export const BISHOP_CUES: readonly CueDef[] = [
  { id: 'boss.v-bishop.chant.tell', bus: 'sfx', jitter: 0.03, layers: [tone('sine', R * 2, 0.6, 0.05, { attack: 0.3, vibrato: [5, 10] }), tone('sine', R * 3, 0.6, 0.035, { attack: 0.35 })] },
  { id: 'boss.v-bishop.chant.attack', bus: 'sfx', jitter: 0.03, layers: [tone('triangle', R * 4, 0.9, 0.05), tone('sine', R * 6, 1.1, 0.03, { at: 0.08 })] },
  { id: 'boss.v-bishop.pillars.tell', bus: 'sfx', jitter: 0.02, layers: [tone('saw', R * 2, 0.9, 0.04, { attack: 0.5, cutoff: 700, cutoffEnd: 2200 }), tone('sine', R * 4, 0.9, 0.04, { attack: 0.6, freqEnd: R * 6 })] },
  { id: 'boss.v-bishop.mark', bus: 'sfx', jitter: 0.02, layers: [tone('triangle', R * 8, 1.2, 0.06), tone('sine', R * 12, 1.4, 0.03, { at: 0.04, vibrato: [6, 14] })] },
  { id: 'boss.v-bishop.pillars.attack', bus: 'sfx', jitter: 0.02, duck: [5, 0.5], layers: [noise(3200, 0.7, 0.16, { q: 0.6, freqEnd: 900 }), tone('sine', R, 0.8, 0.16, { freqEnd: R * 0.6 }), tone('triangle', R * 8, 0.5, 0.05, { freqEnd: R * 4 })] },
  { id: 'boss.v-bishop.ward', bus: 'sfx', jitter: 0.05, layers: [tone('triangle', R * 10, 0.35, 0.05), tone('sine', R * 15, 0.4, 0.025, { at: 0.02 })] },
  { id: 'boss.v-bishop.begin', bus: 'sfx', jitter: 0.01, duck: [6, 0.5], layers: [
    tone('saw', R * 2, 1.6, 0.06, { attack: 0.2, cutoff: 800, cutoffEnd: 2000 }),
    tone('saw', R * 3, 1.5, 0.045, { at: 0.2, attack: 0.15, cutoff: 800, cutoffEnd: 1800 }),
    tone('sine', R, 1.8, 0.14, { freqEnd: R * 0.9 }),
    noise(600, 0.9, 0.06, { q: 0.6, freqEnd: 200 }),
  ] },
  { id: 'boss.v-bishop.wave', bus: 'sfx', jitter: 0.02, layers: [tone('saw', R * 3, 1.1, 0.045, { attack: 0.1, cutoff: 900, cutoffEnd: 1900 }), tone('sine', R * 1.5, 1.2, 0.1)] },
  { id: 'boss.v-bishop.won', bus: 'sfx', jitter: 0.01, duck: [6, 0.6], layers: [
    tone('triangle', R * 4, 1.2, 0.07), tone('triangle', R * 5, 1.2, 0.06, { at: 0.12 }), tone('triangle', R * 6, 1.4, 0.06, { at: 0.24 }),
    noise(5200, 0.8, 0.05, { at: 0.24, q: 0.8, freqEnd: 1800 }),
  ] },
  { id: 'boss.v-bishop.defeat', bus: 'sfx', jitter: 0.02, duck: [8, 0.7], layers: [tone('sine', R * 8, 1.0, 0.08, { freqEnd: R * 16 }), noise(4800, 0.7, 0.13, { q: 0.7, freqEnd: 1400 }), tone('sine', R * 0.5, 1.0, 0.16, { freqEnd: R * 0.3 })] },
  { id: 'boss.v-bishop.shatter', bus: 'sfx', jitter: 0.03, layers: [noise(4400, 0.9, 0.17, { q: 0.6, freqEnd: 900 }), tone('triangle', R * 12, 0.8, 0.06, { freqEnd: R * 6 }), tone('sine', R * 6, 1.4, 0.05, { at: 0.1 })] },
];
