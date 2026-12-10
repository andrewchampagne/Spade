/**
 * The Jacks' Trial Seals (J♣ J♠ J♦ J♥): each Jack's court is a swarm trial (`../trialSpec.ts`, the user 2026-12-10),
 * and its boss is the Seal that keeps it: the Jack's crest in a turning ring of runes. Pure.
 *
 * The framework fights a face card's boss, so the trial is a boss that cannot be fought until the swarm is beaten:
 *  - It floats high over the ring's centre, out of the way, and never deals damage (contact 0, its one attack a
 *    harmless pulse that keeps the room breathing).
 *  - It is invulnerable while the trial runs (every hit is blocked). Its bar drains with each kill (the run's kill count
 *    since it was born, against the trial's total), so the bar is the trial's progress.
 *  - It knows the trial began and ended from the watch gate (`TRIAL.gate`), the arena's own lock: closed = running,
 *    open again = won. Failsafes: a kill also starts it; every kill counted for 2 s also wins it.
 *  - Won: it descends to just above the floor, flares and waits at 1 HP: one strike claims the trial (the framework's
 *    shatter, J gold, a heart) and the index gate opens.
 * Deterministic: no randomness at all.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef, CueDef, CueLayer, HitInfo } from '../../../schema/index.ts';
import { BOSS, GOLD } from '../../../sim/tuning.ts';
import { beat } from '../beats.ts';
import { TRIAL_GRID, TRIALS, trialTotal, type TrialDef } from '../trialSpec.ts';

/** The Seal's numbers (ticks, tiles, tiles/s, px). The code owns them; progress/P3-COURT.md logs changes. */
export const SEAL = {
  /** The halo (the 64×64 sheet's ring spans 6–60 px down the frame; the feet are its bottom edge). */
  hitbox: { x: -20, y: -56, w: 40, h: 52 },
  /** Idle ticks between pulses. */
  gap: 150,
  pulse: { windup: 54, active: 12, recover: 30 },
  /** Its float: approach rate (1/s) and top speed (tiles/s) toward its post (the descent's once won); the bob (tiles, Hz). */
  rate: 2.4,
  speed: 4,
  fall: 10,
  bob: { amp: 0.3, hz: 0.35 },
  /** The bar never shows below this share while the trial runs (so it reads "not yet" until won). */
  barFloor: 0.04,
  /** Every kill counted and the gate still shut this long: won anyway (the failsafe). */
  failsafe: 240,
  /** Ticks between the trial's win and the Seal settling (its descent; the room's flare). */
  descend: 150,
} as const;

export type SealStage = 'wait' | 'trial' | 'won';

export interface SealState {
  /** The run's kills when it was born. */
  k0: number;
  /** The trial's spawns in all. */
  total: number;
  stage: SealStage;
  /** Ticks in this stage. */
  t: number;
  /** Ticks alive (the bob). */
  life: number;
  /** Ticks every kill has been counted (the failsafe's clock). */
  held: number;
  /** The watch gate has been seen shut (the arena locked). */
  shut: boolean;
}

const ATTACKS: Record<string, AttackDef> = {
  pulse: { id: 'pulse', weight: 1, windup: SEAL.pulse.windup, active: SEAL.pulse.active, recover: SEAL.pulse.recover, damage: 0 },
};

/** The trial's VFX ids: `court.trial.<suit>.<pulse|won|ward>` (`arena/trial.fx.view.ts`). */
const fxId = (trial: TrialDef): string => `court.trial.${trial.suit.toLowerCase()}`;

/** Kills since it was born, clamped to the trial. */
const killed = (s: SealState, ctx: ActorContext): number => Math.max(0, Math.min(s.total, ctx.run.stats.kills - s.k0));

function enter(s: SealState, stage: SealStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Every tick in every stage it runs (idle and attacks): the watch, the bar, the float. */
function watch(self: Actor<SealState>, ctx: ActorContext, trial: TrialDef): void {
  const s = self.state;
  s.life++;
  s.t++;
  // A flyer that still collides: gravity 0 drops through the one-ways, and the framework keeps its sub-tile remainders
  // (free flight, `collides: false`, rounds slow drifts away and it would stall short of its post).
  self.gravity = 0;
  const shut = ctx.solid(TRIAL_GRID.gate.x, TRIAL_GRID.gate.y);
  if (shut) s.shut = true;
  const k = killed(s, ctx);
  if (s.stage === 'wait' && (shut || k > 0)) {
    enter(s, 'trial');
    beat(ctx, 'decree', self.x, self.y - 1.9, 1.2);
    ctx.emit({ kind: 'toast', text: `${trial.title} begins` });
    ctx.emit({ kind: 'cue', id: `boss.${trial.boss}.begin`, x: self.x, y: self.y - 1 });
  }
  if (s.stage === 'trial') {
    s.held = k >= s.total ? s.held + 1 : 0;
    if ((s.shut && !shut) || s.held >= SEAL.failsafe) {
      enter(s, 'won');
      beat(ctx, 'beam', self.x, self.y - 1.9, 2);
      ctx.emit({ kind: 'toast', text: 'Trial won: strike the Seal' });
      ctx.emit({ kind: 'cue', id: `boss.${trial.boss}.won`, x: self.x, y: self.y - 1 });
      ctx.emit({ kind: 'vfx', id: `${fxId(trial)}.won`, x: self.x, y: self.y - 1.9, dir: 1 });
      ctx.emit({ kind: 'light', x: self.x, y: self.y - 1.9, radius: 9, ticks: 90, color: '#fff4c8' });
    }
  }
  // The bar: full while waiting, draining by kills while the trial runs, one strike's worth once won.
  if (s.stage === 'won') self.hp = 1;
  else {
    const left = s.stage === 'wait' ? 1 : Math.max(SEAL.barFloor, 1 - k / Math.max(1, s.total));
    self.hp = Math.max(2, Math.round(self.maxHp * left));
  }
  // The float: its post over the ring's centre (high while it watches, low once won), bobbing.
  const postY = TRIAL_GRID.floorY - (s.stage === 'won' ? TRIAL_GRID.rest : TRIAL_GRID.watch);
  const bob = Math.sin((s.life / 120) * Math.PI * 2 * SEAL.bob.hz) * SEAL.bob.amp * (s.stage === 'won' ? 0.5 : 1);
  const ty = postY + bob;
  const top = s.stage === 'won' ? SEAL.fall : SEAL.speed;
  const clamp = (v: number): number => Math.max(-top, Math.min(top, v));
  self.vx = clamp((TRIAL_GRID.centerX - self.x) * SEAL.rate);
  self.vy = clamp((ty - self.y) * SEAL.rate);
  // Never turned: the crest's J would read mirrored.
  self.facing = 1;
}

function sealBrain(trial: TrialDef): BossBrain<SealState> {
  return {
    init(self, ctx) {
      self.gravity = 0;
      // Born at its post: it watches from the start (the title card shows it floating).
      self.y = TRIAL_GRID.floorY - TRIAL_GRID.watch;
      beat(ctx, 'init', self.x, self.y);
      return { k0: ctx.run.stats.kills, total: trialTotal(trial), stage: 'wait', t: 0, life: 0, held: 0, shut: false };
    },
    idle(self, ctx) {
      watch(self, ctx, trial);
      self.anim = self.state.stage === 'won' ? 'awake' : 'idle';
    },
    choose: () => 'pulse',
    attack(self, _atk, stage, t, ctx) {
      watch(self, ctx, trial);
      const won = self.state.stage === 'won';
      if (stage === 'windup') {
        self.anim = 'pulse';
        if (t === 0) beat(ctx, 'tell', self.x, self.y - 1.9, won ? 1 : 0.5);
      } else if (stage === 'active') {
        self.anim = 'pulse';
        if (t === 0) {
          ctx.emit({ kind: 'vfx', id: `${fxId(trial)}.pulse`, x: self.x, y: self.y - 1.9, dir: won ? 2 : 1 });
          ctx.emit({ kind: 'light', x: self.x, y: self.y - 1.9, radius: won ? 7 : 5, ticks: 30, color: '#fff4c8' });
        }
      } else self.anim = won ? 'awake' : 'idle';
    },
    onHit(self, hit: HitInfo, ctx) {
      if (self.state.stage !== 'won') {
        // Not yet: the ward rings (blocked; the framework plays the clank).
        ctx.emit({ kind: 'vfx', id: `${fxId(trial)}.ward`, x: self.x, y: self.y - 1.9, dir: hit.fromX >= self.x ? 1 : -1 });
        return 0;
      }
      beat(ctx, 'defeat', self.x, self.y - 1.9, 2);
      return Math.max(1, hit.damage);
    },
  };
}

const ANIMS = {
  idle: { frames: 12, fps: 10 },
  pulse: { frames: 8, fps: 16 },
  awake: { frames: 12, fps: 14 },
  death: { frames: 6, fps: 10, loop: false },
} as const;

/** Each suit's glow and light (the crest's own colours). */
const GLOW: Readonly<Record<TrialDef['suit'], { glow: string; light: string }>> = {
  C: { glow: '#5fe3d2', light: '#a8fff0' },
  S: { glow: '#f4e3b5', light: '#dfe8f5' },
  D: { glow: '#e3b440', light: '#ffd2a8' },
  H: { glow: '#ffc04a', light: '#ff9e5e' },
};

const sealDef = (trial: TrialDef): BossDef<SealState> => ({
  id: trial.boss,
  name: trial.title,
  kind: 'court',
  face: 'J',
  hp: BOSS.hp['knave']!,
  bar: 'modest',
  phases: [{ at: 1, attacks: ['pulse'] }],
  attacks: ATTACKS,
  contactDamage: 0,
  hitbox: SEAL.hitbox,
  gold: GOLD.courtClear.J,
  heal: GOLD.courtHeal,
  gap: SEAL.gap,
  brain: sealBrain(trial),
  view: {
    // `assets/court/grids/court-seal-<suit>.grid.ts` (procedural, `assets/court/gen/seal.ts`): feet on the bottom row.
    sheet: `court-seal-${trial.suit.toLowerCase()}`,
    anims: ANIMS,
    glow: { color: GLOW[trial.suit].glow, radius: 3, flicker: true },
    light: { color: GLOW[trial.suit].light, radius: 5, flicker: true },
  },
});

export const TRIAL_SEALS: readonly BossDef<SealState>[] = TRIALS.map(sealDef);

// ---- Cues (`boss.<id>.*`): a chime for the pulse, a horn for the start, a rising chord for the win, glass for the end.
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });

/** Each trial's key note (Hz): ♣ lanterns low and warm, ♠ clouds airy, ♦ steel bright, ♥ the hunt's horn. */
const ROOT: Readonly<Record<TrialDef['suit'], number>> = { C: 196, S: 262, D: 233, H: 175 };

function sealCues(trial: TrialDef): CueDef[] {
  const b = `boss.${trial.boss}`;
  const r = ROOT[trial.suit];
  return [
    { id: `${b}.pulse.tell`, bus: 'sfx', jitter: 0.03, layers: [tone('sine', r * 2, 0.5, 0.05, { attack: 0.3, freqEnd: r * 3, vibrato: [6, 18] }), noise(2400, 0.45, 0.03, { attack: 0.35, q: 1.2 })] },
    { id: `${b}.pulse.attack`, bus: 'sfx', jitter: 0.03, layers: [tone('triangle', r * 4, 0.7, 0.06), tone('sine', r * 6, 0.9, 0.035, { at: 0.06 }), tone('sine', r, 0.6, 0.07, { freqEnd: r * 0.8 })] },
    { id: `${b}.begin`, bus: 'sfx', jitter: 0.01, duck: [6, 0.5], layers: [
      tone('saw', r, 1.4, 0.07, { attack: 0.12, cutoff: 900, cutoffEnd: 2400 }),
      tone('saw', r * 1.5, 1.3, 0.05, { at: 0.18, attack: 0.1, cutoff: 900, cutoffEnd: 2200 }),
      tone('sine', r * 0.5, 1.6, 0.14, { freqEnd: r * 0.45 }),
      noise(700, 0.8, 0.08, { q: 0.6, freqEnd: 200 }),
    ] },
    { id: `${b}.won`, bus: 'sfx', jitter: 0.01, duck: [6, 0.6], layers: [
      tone('triangle', r * 2, 1.2, 0.07),
      tone('triangle', r * 2.52, 1.2, 0.06, { at: 0.12 }),
      tone('triangle', r * 3, 1.4, 0.06, { at: 0.24 }),
      tone('sine', r * 4, 1.8, 0.05, { at: 0.36, vibrato: [5, 12] }),
      noise(6000, 0.9, 0.03, { at: 0.36, q: 0.8 }),
    ] },
    { id: `${b}.defeat`, bus: 'sfx', jitter: 0.02, duck: [8, 0.7], layers: [tone('sine', r * 4, 1.0, 0.08, { freqEnd: r * 8 }), noise(5200, 0.6, 0.12, { q: 0.7, freqEnd: 1600 }), tone('sine', r * 0.5, 0.9, 0.16, { freqEnd: r * 0.3 })] },
    { id: `${b}.shatter`, bus: 'sfx', jitter: 0.03, layers: [noise(4800, 0.9, 0.18, { q: 0.6, freqEnd: 900 }), tone('triangle', r * 6, 0.8, 0.07, { freqEnd: r * 3 }), tone('sine', r * 3, 1.4, 0.05, { at: 0.1 })] },
  ];
}

export const TRIAL_CUES: readonly CueDef[] = TRIALS.flatMap(sealCues);
