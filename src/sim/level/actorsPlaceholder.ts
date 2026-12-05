/**
 * Placeholder enemies (ARCHITECTURE §4.3): any enemy id no pack has registered plays as a silhouette box of its
 * roster size with a generic brain for its role, so every level is playable before its stream lands. Role and size
 * come from `src/content/roster.ts`, else `props.role`, else crawler. The view draws `ph-actor-<role>-<size>`.
 * Behaviours follow §13.1's defaults and BIOME_KIT §5 (≥ 54-tick windups with a glint, 2.5 s cooldowns). Pure.
 */
import type { RosterEntry } from '../../content/roster.ts';
import { THREAT_COST } from '../../content/roster.ts';
import type { Actor, ActorContext, EnemyBrain, EnemyDef, EnemyRole, EntityProps, HitInfo, SizeClass } from '../../schema/index.ts';
import { ACTORS, GOLD, secs } from '../tuning.ts';
import {
  aimAt, canStep, dxToNil, faceNil, interrupt, NIL_MID, newAwareness, newCycle, patrol, sense, startWindup, stepCycle,
  type AttackCycle, type Awareness, type CycleTiming,
} from './actorsKit.ts';

interface PhState {
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  homeY: number;
  /** Lunge / dive / charge direction and target. */
  dir: 1 | -1;
  tx: number;
  ty: number;
}

const roleRange = (role: EnemyRole): number => (role === 'crawler' || role === 'minion' ? ACTORS.awareCrawler : role === 'elite' ? ACTORS.awareElite : ACTORS.aware);

/** Generic timings by role (BIOME_KIT §5 defaults; §13.2 rows as the model). */
const TIMING: Readonly<Record<EnemyRole, CycleTiming>> = {
  crawler: { windup: 54, active: 1, recover: 1, cooldown: 0 },
  minion: { windup: 54, active: 1, recover: 1, cooldown: 0 },
  flitter: { windup: 60, active: secs(0.6), recover: secs(0.8), cooldown: ACTORS.cooldownTicks },
  ranged: { windup: 66, active: 12, recover: secs(0.5), cooldown: ACTORS.cooldownTicks },
  sentinel: { windup: 72, active: 12, recover: secs(0.5), cooldown: secs(3) },
  warden: { windup: 72, active: secs(0.3), recover: secs(0.5), cooldown: ACTORS.cooldownTicks },
  brute: { windup: 84, active: secs(1.2), recover: secs(0.8), cooldown: ACTORS.cooldownTicks },
  elite: { windup: 66, active: secs(1), recover: secs(0.7), cooldown: secs(1.2) },
  hazard: { windup: 54, active: 1, recover: 1, cooldown: 0 },
};

const SPEED: Readonly<Record<EnemyRole, number>> = {
  crawler: 2.5, minion: 3, flitter: 2.5, ranged: 1.2, sentinel: 0, warden: 1.5, brute: 1.5, elite: 1.8, hazard: 0,
};

function makeBrain(id: string, role: EnemyRole, halfW: number): EnemyBrain<PhState> {
  const cue = `enemy.${id}`;
  const t = TIMING[role];
  const shot = (self: Actor<PhState>, ctx: ActorContext, speed: number, ghost = false): void => {
    const x = self.x + self.facing * halfW;
    const y = self.y - halfW * 1.4;
    const v = aimAt(x, y, ctx.player.x, ctx.player.y - NIL_MID, speed);
    ctx.shoot({ sprite: 'ph-shot', x, y, vx: v.vx, vy: v.vy, damage: 1, radius: 3, life: secs(3), ghost });
  };
  return {
    init: (self) => ({ mem: newAwareness(), cyc: newCycle(secs(1)), homeX: self.x, homeY: self.y, dir: self.facing, tx: self.x, ty: self.y }),
    tick(self, ctx) {
      const s = self.state;
      const aware = sense(self, s.mem, ctx, roleRange(role));
      const fire = stepCycle(s.cyc, t);
      const st = s.cyc.stage;
      if (role === 'hazard') {
        self.vx = 0;
        self.anim = 'idle';
        return;
      }
      if (role === 'flitter') {
        self.gravity = 0;
        if (fire) {
          s.tx = ctx.player.x;
          s.ty = ctx.player.y - NIL_MID; // §13.2: dives aim at Nil's position at the end of the tell
        }
        if (st === 'active') {
          const v = aimAt(self.x, self.y - 0.4, s.tx, s.ty, 12);
          self.vx = v.vx;
          self.vy = v.vy;
          self.anim = 'attack';
        } else if (st === 'windup' || st === 'recover') {
          self.vx = self.vy = 0;
          self.anim = st;
        } else if (aware) {
          faceNil(self, ctx);
          const v = aimAt(self.x, self.y, ctx.player.x, ctx.player.y - 3.5, SPEED.flitter); // hover ≈ 3.5 above Nil
          self.vx = v.vx;
          self.vy = v.vy;
          self.anim = 'move';
          if (s.cyc.cooldown === 0 && Math.abs(dxToNil(self, ctx)) < 8) startWindup(s.cyc, self, ctx, cue);
        } else {
          const v = aimAt(self.x, self.y, s.homeX, s.homeY, SPEED.flitter);
          const near = Math.hypot(self.x - s.homeX, self.y - s.homeY) < 0.2;
          self.vx = near ? 0 : v.vx;
          self.vy = near ? 0 : v.vy;
          self.anim = 'idle';
        }
        return;
      }
      if (st === 'windup' || st === 'recover') {
        self.vx = 0;
        self.anim = st;
        if (st === 'windup') faceNil(self, ctx);
        return;
      }
      if (st === 'active') {
        if (fire) {
          if (role === 'ranged' || role === 'sentinel') shot(self, ctx, role === 'sentinel' ? 12 : 9);
          if (role === 'warden' && Math.abs(dxToNil(self, ctx)) < 3) ctx.push(self.facing * (2 / 0.3), 0, secs(0.3)); // shove 2 tiles
          s.dir = self.facing;
        }
        self.anim = 'attack';
        if (role === 'brute' || role === 'elite') {
          // A charge: 10 tiles/s until a wall or a ledge; heavy (2 hearts) while it runs.
          const go = canStep(self, ctx, halfW, s.dir);
          self.vx = go ? s.dir * 10 : 0;
          ctx.attackBox(self, { x: -halfW * 16, y: -halfW * 28, w: halfW * 32 + 4, h: halfW * 28 }, 2);
          if (!go) {
            s.cyc.stage = 'recover';
            s.cyc.t = 0;
            self.stun = secs(1.2); // a wall stuns it (the Quartz Hulk's rule)
          }
        } else self.vx = 0;
        return;
      }
      // Ready: patrol, or close in when aware and attack off cooldown.
      if (aware && role !== 'crawler' && role !== 'minion') {
        faceNil(self, ctx);
        const dx = Math.abs(dxToNil(self, ctx));
        const want = role === 'ranged' ? (dx < 5 ? -1 : dx > 8 ? 1 : 0) : role === 'sentinel' ? 0 : dx > 2 ? 1 : 0;
        const dir = (want < 0 ? -self.facing : self.facing) as 1 | -1;
        self.vx = want !== 0 && canStep(self, ctx, halfW, dir) ? dir * SPEED[role] : 0;
        self.anim = self.vx !== 0 ? 'move' : 'idle';
        const inReach = role === 'warden' ? dx < 2.5 : true;
        if (s.cyc.cooldown === 0 && inReach && self.onGround) startWindup(s.cyc, self, ctx, cue);
        return;
      }
      if (SPEED[role] > 0) patrol(self, ctx, { homeX: s.homeX, range: 4 }, halfW, SPEED[role]);
      else {
        self.vx = 0;
        self.anim = 'idle';
      }
    },
    onHit(self, hit: HitInfo) {
      if (role === 'hazard') return 0;
      // Wardens: a frontal shield (pogo it, hit it from behind, or break it with the Maul).
      if (role === 'warden' && hit.source === 'melee' && hit.dir === 'side' && !hit.breaksShield) {
        const fromFront = (hit.fromX - self.x) * self.facing > 0;
        if (fromFront) return 0;
      }
      if (self.state.cyc.stage === 'windup' && role !== 'brute' && role !== 'elite') interrupt(self.state.cyc, secs(1.2));
      return hit.damage;
    },
  };
}

/** The placeholder def for an id: roster row, else `props.role`, else a crawler. */
export function placeholderDef(id: string, row: RosterEntry | undefined, props: EntityProps = {}): EnemyDef<PhState> {
  const propRole = typeof props['role'] === 'string' && props['role'] in THREAT_COST ? (props['role'] as EnemyRole) : undefined;
  const role: EnemyRole = row?.role ?? propRole ?? 'crawler';
  const size: SizeClass = row?.size ?? (role === 'brute' || role === 'elite' ? 'L' : role === 'crawler' || role === 'flitter' || role === 'minion' ? 'S' : 'M');
  const hitbox = ACTORS.box[size];
  const gold = role === 'minion' || role === 'hazard' ? 0 : role === 'elite' ? GOLD.eliteKill : GOLD.kill;
  return {
    id, name: row?.name ?? id, suit: row?.suit ?? 'void', role, size,
    hp: ACTORS.hp[role], contactDamage: 1, gold, hitbox, knockback: 1, threat: THREAT_COST[role],
    pogo: true,
    brain: makeBrain(id, role, hitbox.w / 32),
    view: {
      sheet: `ph-actor-${role}-${size}`,
      anims: { idle: { frames: 1, fps: 1 }, move: { frames: 1, fps: 1 }, windup: { frames: 1, fps: 1 }, attack: { frames: 1, fps: 1 }, recover: { frames: 1, fps: 1 }, hurt: { frames: 1, fps: 1 }, death: { frames: 1, fps: 1 } },
      glow: { color: '#fff4c8', radius: 2 },
    },
  };
}
