/**
 * The test boss (ARCHITECTURE §4.3's boss fallback; P2-T07/T12): two attacks on the shared state machine
 * (`src/sim/level/boss.ts`), a lunge and a fan, and a second phase at 50% that doubles the fan. Any boss id no pack
 * has registered yet (`knave`, `v-bishop`, `god`…) plays as this, with that id's HP, rewards and bar
 * (`testBossFor`). Fun first: every attack telegraphs ≥ 54 ticks with a glint, has one clear answer and a punish
 * window long enough for 2–3 Edge hits (the Edge swings every 34 ticks). Pure.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef } from '../../schema/index.ts';
import { aimAt, dxToNil, faceNil, NIL_MID } from '../../sim/level/actorsKit.ts';
import { BOSS, GOLD, VOID, secs } from '../../sim/tuning.ts';

interface TestBossState {
  /** The lunge's direction, fixed when it starts. */
  dir: 1 | -1;
}

/** Numbers (ticks, tiles/s, px). */
export const TEST_BOSS = {
  idleSpeed: 1.6,
  /** It drifts to this distance from Nil between attacks. */
  keep: 4.5,
  lungeSpeed: 13,
  fanShots: 5,
  fanSpread: 0.9,
  fanSpeed: 7,
  /** Phase 2: a second volley this many ticks later, offset half a step (the gaps move). */
  fanEcho: 18,
} as const;

/** Answers: lunge → jump it or dash through, punish the recovery; fan → stand in a gap, then close in. */
export const TEST_BOSS_ATTACKS: Readonly<Record<string, AttackDef>> = {
  lunge: { id: 'lunge', weight: 1, windup: 66, active: secs(0.25), recover: secs(0.8), damage: 1 },
  fan: { id: 'fan', weight: 1, windup: 72, active: secs(0.2), recover: secs(0.7), damage: 1 },
};

const LUNGE_BOX = { x: 4, y: -36, w: 22, h: 30 };

const fan = (self: Actor<TestBossState>, ctx: ActorContext, offset: number): void => {
  const x = self.x + self.facing * 0.6;
  const y = self.y - 1.8;
  const aim = aimAt(x, y, ctx.player.x, ctx.player.y - NIL_MID, 1);
  const base = Math.atan2(aim.vy, aim.vx);
  const n = TEST_BOSS.fanShots;
  for (let i = 0; i < n; i++) {
    const a = base + ((i - (n - 1) / 2 + offset) / (n - 1)) * TEST_BOSS.fanSpread * 2;
    ctx.shoot({ sprite: 'boss-shot', x, y, vx: Math.cos(a) * TEST_BOSS.fanSpeed, vy: Math.sin(a) * TEST_BOSS.fanSpeed, damage: 1, radius: 3, life: secs(3) });
  }
};

export const TEST_BOSS_BRAIN: BossBrain<TestBossState> = {
  init: () => ({ dir: 1 }),
  idle(self, ctx) {
    faceNil(self, ctx);
    const dx = dxToNil(self, ctx);
    const gap = Math.abs(dx) - TEST_BOSS.keep;
    self.vx = Math.abs(gap) > 0.5 ? Math.sign(dx) * Math.sign(gap) * TEST_BOSS.idleSpeed : 0;
    self.anim = self.vx !== 0 ? 'move' : 'idle';
  },
  attack(self, attack, stage, t, ctx) {
    if (stage === 'windup') {
      faceNil(self, ctx);
      // The lunge crouches back a step; the fan raises its arms (the clip shows it).
      self.vx = attack.id === 'lunge' && t < 24 ? -self.facing * 0.8 : 0;
      self.anim = 'windup';
      return;
    }
    if (stage === 'recover') {
      self.vx = 0;
      self.anim = 'recover';
      return;
    }
    self.anim = 'attack';
    if (attack.id === 'lunge') {
      if (t === 0) self.state.dir = self.facing;
      self.vx = self.state.dir * TEST_BOSS.lungeSpeed;
      ctx.attackBox(self, LUNGE_BOX, attack.damage);
    } else {
      self.vx = 0;
      if (t === 0) fan(self, ctx, 0);
      if (t === TEST_BOSS.fanEcho && phaseOf(self) >= 2) fan(self, ctx, 0.5);
    }
  },
  onPhase(self) {
    self.state.dir = self.facing;
  },
};

/** The phase from HP (the brain has no handle on the machine; phase 2 begins at 50%). */
const phaseOf = (self: Actor<unknown>): number => (self.hp <= self.maxHp * 0.5 ? 2 : 1);

const NAMES: Readonly<Record<string, string>> = {
  knave: 'The Knave', matriarch: 'The Matriarch', sovereign: 'The Sovereign', 'v-bishop': 'The Void Bishop',
  'v-cultist': 'The Void Cultist', 'v-horror': 'The Void Horror', god: 'The God of Spades', 'test-boss': 'The Test Boss',
};
const FACE: Readonly<Record<string, 'J' | 'Q' | 'K'>> = { knave: 'J', matriarch: 'Q', sovereign: 'K' };

/** The test boss standing in for `id`: its HP (`BOSS.hp`), kind, bar and rewards (§14.1, §15). */
export function testBossFor(id: string): BossDef<TestBossState> {
  const face = FACE[id];
  const kind = face ? 'court' : id === 'god' ? 'god' : id.startsWith('v-') ? 'void' : 'void';
  return {
    id, name: NAMES[id] ?? id, kind, ...(face ? { face } : {}),
    hp: BOSS.hp[id] ?? BOSS.hp['knave']!,
    bar: kind === 'god' ? 'wide' : 'modest',
    phases: [{ at: 1, attacks: ['lunge', 'fan'] }, { at: 0.5, attacks: ['lunge', 'fan'] }],
    attacks: TEST_BOSS_ATTACKS,
    contactDamage: 1,
    hitbox: { x: -14, y: -44, w: 28, h: 44 },
    gold: face ? GOLD.courtClear[face] : 0,
    heal: face ? GOLD.courtHeal : kind === 'void' ? VOID.winHeal : 0,
    gap: secs(0.7),
    brain: TEST_BOSS_BRAIN,
    view: {
      sheet: 'test-boss',
      anims: {
        idle: { frames: 1, fps: 1 }, move: { frames: 1, fps: 1 }, windup: { frames: 1, fps: 1 }, attack: { frames: 1, fps: 1 },
        recover: { frames: 1, fps: 1 }, roar: { frames: 1, fps: 1 }, death: { frames: 1, fps: 1 },
      },
      glow: { color: '#fff4c8', radius: 3 },
      light: { color: '#e6c27a', radius: 3 },
    },
  };
}

/** The core test boss (`test-boss`), registered by the core pack. */
export const TEST_BOSS_DEF: BossDef<TestBossState> = testBossFor('test-boss');
