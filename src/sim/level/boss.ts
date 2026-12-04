/**
 * The shared boss state machine (DESIGN_BIBLE §14.2, the `boss-design` skill; ARCHITECTURE §4.2). One per boss
 * actor; the def's `BossBrain` fills each stage:
 *   intro (the title card, 216 ticks: inactive, unhittable) → idle (`brain.idle`, `def.gap` ticks) → choose
 *   (weighted, seeded, never the same attack twice in a row; or `brain.choose`) → windup (≥ 54 ticks; a glint and
 *   the tell `boss.<id>.<attack>.tell` on its first tick) → active → recover (the punish window) → idle …
 *   An HP threshold → roar (0.6 s, invulnerable, knocks an adjacent Nil back 3 tiles, trauma 0.5) → idle.
 *   0 HP → defeat (0.5 s at ≈ 30% speed via hit-stop) → 'defeated': the actor runtime shatters it into cards,
 *   pays gold and hearts and opens the exit.
 * Pure; `actors.ts` drives it.
 */
import type { Actor, ActorContext, AttackDef, BossDef, HitInfo } from '../../schema/index.ts';
import { BOSS } from '../tuning.ts';
import type { HitResult } from './hits.ts';

export type BossStage = 'intro' | 'idle' | 'windup' | 'active' | 'recover' | 'roar' | 'defeat';

/** The machine's state for one boss (framework-owned; the brain's own state is `Actor.state`). */
export interface BossRun {
  readonly def: BossDef<unknown>;
  stage: BossStage;
  /** Ticks in the current stage. */
  t: number;
  /** The attack in progress (windup, active, recover), else null. */
  attack: AttackDef | null;
  /** The last attack chosen (never chosen twice in a row). */
  last: string | null;
  /** 1-based phase. */
  phase: number;
  /** Ticks left of the bar's flash (phase roar). */
  barFlash: number;
}

export function createBossRun(def: BossDef<unknown>, intro: number = BOSS.introTicks): BossRun {
  return { def, stage: intro > 0 ? 'intro' : 'idle', t: 0, attack: null, last: null, phase: 1, barFlash: 0 };
}

/** An attack's telegraph length: never under 54 ticks (§14.2). */
export const windupOf = (a: AttackDef): number => Math.max(BOSS.minWindup, a.windup);

/** The phase (1-based) for an HP fraction: the last phase whose `at` is ≥ the fraction. */
export function phaseFor(def: BossDef<unknown>, hp: number, maxHp: number): number {
  const f = maxHp > 0 ? hp / maxHp : 0;
  let phase = 1;
  def.phases.forEach((p, i) => {
    if (i > 0 && f <= p.at) phase = i + 1;
  });
  return phase;
}

/** The attacks a phase may use (its list, filtered by `minPhase`). */
export function phaseAttacks(def: BossDef<unknown>, phase: number): AttackDef[] {
  const ph = def.phases[Math.min(def.phases.length, phase) - 1] ?? def.phases[0];
  return (ph?.attacks ?? []).map((id) => def.attacks[id]).filter((a): a is AttackDef => !!a && (a.minPhase ?? 1) <= phase);
}

/** §14.2 choose: weighted seeded pick from the phase's attacks, never `last` again while another exists. */
export function chooseAttack(def: BossDef<unknown>, phase: number, last: string | null, next: () => number): AttackDef {
  const all = phaseAttacks(def, phase);
  const pool = all.length > 1 ? all.filter((a) => a.id !== last) : all;
  if (pool.length === 0) throw new Error(`[boss] ${def.id} has no attacks in phase ${phase}`);
  const total = pool.reduce((s, a) => s + Math.max(0, a.weight), 0);
  let r = next() * total;
  for (const a of pool) {
    r -= Math.max(0, a.weight);
    if (r < 0) return a;
  }
  return pool[pool.length - 1]!;
}

const enter = (run: BossRun, stage: BossStage): void => {
  run.stage = stage;
  run.t = 0;
};

/**
 * One tick of the machine. Returns 'defeated' on the tick the defeat beat ends (the runtime removes the boss and pays
 * out); otherwise null. During intro, roar and defeat the boss is invulnerable and deals no contact damage
 * (`bossInvulnerable`).
 */
export function tickBoss(self: Actor<unknown>, run: BossRun, ctx: ActorContext): 'defeated' | null {
  const def = run.def;
  const brain = def.brain;
  if (run.barFlash > 0) run.barFlash--;
  const still = (anim: string): void => {
    self.vx = 0;
    if (self.gravity === 0) self.vy = 0;
    self.anim = anim;
  };
  switch (run.stage) {
    case 'intro':
      still('idle');
      if (++run.t >= BOSS.introTicks) enter(run, 'idle');
      return null;
    case 'idle': {
      if (brain.idle) brain.idle(self, ctx);
      else still('idle');
      if (++run.t < (def.gap ?? BOSS.gapTicks)) return null;
      const custom = brain.choose?.(self, run.phase, ctx);
      const atk = (custom ? def.attacks[custom] : undefined) ?? chooseAttack(def, run.phase, run.last, () => ctx.rng.next());
      run.attack = atk;
      run.last = atk.id;
      enter(run, 'windup');
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `boss.${def.id}.${atk.id}.tell`, x: self.x, y: self.y - 1 });
      return null;
    }
    case 'windup':
    case 'active':
    case 'recover': {
      const atk = run.attack!;
      brain.attack(self, atk, run.stage, run.t, ctx);
      run.t++;
      if (run.stage === 'windup' && run.t >= windupOf(atk)) {
        enter(run, 'active');
        ctx.emit({ kind: 'cue', id: `boss.${def.id}.${atk.id}.attack`, x: self.x, y: self.y - 1 });
      } else if (run.stage === 'active' && run.t >= atk.active) enter(run, 'recover');
      else if (run.stage === 'recover' && run.t >= atk.recover) {
        run.attack = null;
        enter(run, 'idle');
      }
      return null;
    }
    case 'roar': {
      still('roar');
      if (run.t === 0) {
        const dx = ctx.player.x - self.x;
        if (Math.abs(dx) <= BOSS.roarReach && Math.abs(ctx.player.y - self.y) <= BOSS.roarReach + 2) {
          // "Pushes N tiles" = N ÷ (ticks ÷ 120) tiles/s (ActorContext.push).
          ctx.push((dx >= 0 ? 1 : -1) * (BOSS.roarPush / (BOSS.roarTicks / 2 / 120)), -6, BOSS.roarTicks / 2);
        }
      }
      if (++run.t >= BOSS.roarTicks) enter(run, 'idle');
      return null;
    }
    case 'defeat':
      still('death');
      ctx.emit({ kind: 'hitstop', ticks: BOSS.defeatSlow });
      return ++run.t >= BOSS.defeatTicks ? 'defeated' : null;
  }
}

/** No damage dealt or taken in these stages (§14.2, the skill: no contact damage during the roar). */
export const bossInvulnerable = (run: BossRun): boolean => run.stage === 'intro' || run.stage === 'roar' || run.stage === 'defeat';

/**
 * A hit on the boss: blocked while invulnerable; `brain.onHit` adjusts it (wards, weak points); HP falls; crossing a
 * phase threshold roars (the current attack is cancelled, `brain.onPhase` runs); 0 HP starts the defeat.
 */
export function hitBoss(self: Actor<unknown>, run: BossRun, hit: HitInfo, ctx: ActorContext): HitResult {
  if (bossInvulnerable(run)) return { taken: 0, killed: false, blocked: true };
  const def = run.def;
  const taken = def.brain.onHit ? def.brain.onHit(self, hit, ctx) : hit.damage;
  if (taken <= 0) return { taken: 0, killed: false, blocked: true };
  self.hp = Math.max(0, self.hp - taken);
  if (self.hp <= 0) {
    run.attack = null;
    enter(run, 'defeat');
    ctx.emit({ kind: 'cue', id: `boss.${def.id}.defeat`, x: self.x, y: self.y - 1 });
    return { taken, killed: true };
  }
  const phase = phaseFor(def, self.hp, self.maxHp);
  if (phase > run.phase) {
    run.phase = phase;
    run.attack = null;
    run.barFlash = BOSS.roarTicks;
    enter(run, 'roar');
    def.brain.onPhase?.(self, phase, ctx);
    ctx.emit({ kind: 'shake', trauma: BOSS.roarTrauma });
    ctx.emit({ kind: 'cue', id: `boss.${def.id}.roar`, x: self.x, y: self.y - 1 });
  }
  return { taken, killed: false };
}
