/**
 * The Hammer's special, the Red Laser (the user, 2026-12-08: "the hammer can shoot a laser out of it every 10 seconds
 * thats red (the same red as the diamond world), and it deals 2 damage"). `L` raises the hammer (Nil's cast pose), the
 * head charges for 0.14 s, and a beam leaves it toward the cursor (no cursor: ahead of him): it runs the full 18 tiles, through stone and
 * every enemy on its line and hits each once for `LASER.damage` (24, the user 2026-12-09: "80 percent of the attack") through the §7.1 pipeline (crits, the
 * bonus bucket), shoves it, and cuts light hostile shots it crosses. The beam stays on screen for 0.4 s while it fades.
 * The cooldown (10 s) counts from the shot; a level opens with it ready. Only a weapon with `special: 'laser'` has it.
 * The view reads `state`; effects are `vfx` events (`laser.*`) and cues (`weapon.hammer.laser.*`). Pure: no randomness.
 */
import type { HitInfo, RunState, SimEvent, WeaponDef } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerInput, PlayerState } from '../platformer/controller.ts';
import { COMBAT, LASER, TICK_HZ } from '../tuning.ts';
import { specialCooldown, specialDamage } from '../trophies.ts';
import { weaponScale } from './combat.ts';
import { damageMods, resolveDamage } from './damage.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';
import type { SpecialInfo } from './whirl.ts';

/** The beam's step along its line (tiles): hits and stone are tested at this spacing. */
const STEP = 0.2;

/** The beam on screen (full-grid tiles). */
export interface LaserBeam {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** Ticks since it fired. */
  tick: number;
  /** +1 / −1: the way Nil faced. */
  readonly dir: 1 | -1;
  /** The beam's half-width (tiles; grown by Size Charms). */
  readonly halfWidth: number;
  /** Targets it hit and whether it ended against stone (the view draws the splash there). */
  hits: number;
  readonly stone: boolean;
}

/** The charge before it fires: where the beam will go (absolute, tiles; null = ahead). */
export interface LaserCharge {
  tick: number;
  readonly tx: number | null;
  readonly ty: number | null;
}

export interface LaserRuntimeState {
  charge: LaserCharge | null;
  beam: LaserBeam | null;
  /** Ticks until it can fire again (0 = ready; counted from the shot). */
  cd: number;
  /** A buffered press (forgiving inputs, §1.2). */
  buffer: number;
  /** Shots, this level (tests, debug). */
  shots: number;
}

export interface LaserHost {
  readonly run: RunState;
  readonly player: PlayerState;
  readonly hits: HitRegistry;
  readonly def: WeaponDef;
  readonly rng: { next(): number };
  tick(): number;
  event(e: SimEvent): void;
  canAct(): boolean;
  pose(ticks: number): void;
  cancelSwing(): void;
  cut(box: TileBox): { x: number; y: number }[];
  solid(tx: number, ty: number): boolean;
}

export interface LaserRuntime {
  readonly state: LaserRuntimeState;
  step(input: PlayerInput): void;
  hold(input: PlayerInput): void;
  slot(): SpecialInfo;
  hashString(): string;
}

export const hasLaser = (def: Pick<WeaponDef, 'special'>): boolean => def.special === 'laser';

export function createLaser(host: LaserHost): LaserRuntime {
  const { player: p, hits, run } = host;
  const enabled = hasLaser(host.def);
  const s: LaserRuntimeState = { charge: null, beam: null, cd: 0, buffer: 0, shots: 0 };
  const found: Hittable[] = [];
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const ev = (e: SimEvent): void => host.event(e);
  const nilX = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  /** The raised hammer's head: where the beam leaves. */
  const head = (): { x: number; y: number } => ({ x: nilX() + p.facing * LASER.ahead, y: feet() - LASER.height });

  /** The unit direction from the head to the target (or ahead and a little down, at his chest). */
  const aim = (c: LaserCharge): { ux: number; uy: number } => {
    const o = head();
    let dx: number = p.facing * 6;
    let dy = feet() - 1 - o.y;
    if (c.tx !== null && c.ty !== null) {
      dx = c.tx - o.x;
      dy = c.ty - o.y;
    }
    const len = Math.hypot(dx, dy);
    if (len < 0.3) return { ux: p.facing, uy: 0 };
    return { ux: dx / len, uy: dy / len };
  };

  const fire = (c: LaserCharge): void => {
    const o = head();
    const { ux, uy } = aim(c);
    const k = weaponScale(run);
    const hw = LASER.halfWidth * k;
    // March along the line: stop at stone, hit everything the beam's width touches once.
    const seen = new Set<number>();
    let len = 0;
    const stone = false;
    let landed = 0;
    let stop = 0;
    let trauma: number = LASER.trauma;
    const n = Math.floor(LASER.range / STEP);
    for (let i = 1; i <= n; i++) {
      const x = o.x + ux * i * STEP;
      const y = o.y + uy * i * STEP;
      // The beam passes through stone (the user, 2026-12-08: it hits anything on its line, walls or not).
      len = i * STEP;
      box.x0 = x - hw;
      box.x1 = x + hw;
      box.y0 = y - hw;
      box.y1 = y + hw;
      hits.overlapping(box, found);
      for (const h of [...found]) {
        if (seen.has(h.uid)) continue;
        seen.add(h.uid);
        const mods = damageMods({ run, levelTick: host.tick() });
        const roll = mods.critChance > 0 ? host.rng.next() : 1;
        const out = resolveDamage(specialDamage(run, LASER.damage), mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
        const info: HitInfo = { damage: out.damage, source: 'ability', fromX: o.x, crit: out.crit, stagger: false, breaksShield: false, knockback: LASER.knockback };
        const r = h.onHit(info);
        const hb = h.box();
        const hx = (hb.x0 + hb.x1) / 2;
        const hy = Math.max(hb.y0, Math.min(hb.y1, y));
        if (r.blocked) {
          ev({ kind: 'cue', id: 'weapon.hammer.clang', x: hx, y: hy });
          ev({ kind: 'vfx', id: 'hit.clang', x: hx, y: hy, dir: p.facing });
          continue;
        }
        landed++;
        ev({ kind: 'cue', id: 'weapon.hammer.laser.hit', x: hx, y: hy });
        if (r.killed) ev({ kind: 'cue', id: 'player.kill', x: hx, y: hy });
        ev({ kind: 'vfx', id: 'laser.hit', x: hx, y: hy, dir: ux >= 0 ? 1 : -1 });
        if (out.crit) ev({ kind: 'vfx', id: 'hit.crit', x: hx, y: hy });
        stop = Math.max(stop, r.killed ? COMBAT.killHitstop : 2);
        trauma = Math.max(trauma, r.killed ? COMBAT.killTrauma : trauma);
      }
      // A light hostile shot on the line is cut.
      for (const cut of host.cut(box)) ev({ kind: 'vfx', id: 'hit.spark.side', x: cut.x, y: cut.y, dir: p.facing });
    }
    const x1 = o.x + ux * len;
    const y1 = o.y + uy * len;
    s.beam = { x0: o.x, y0: o.y, x1, y1, tick: 0, dir: p.facing, halfWidth: hw, hits: landed, stone };
    s.charge = null;
    s.cd = specialCooldown(run, LASER.cooldown);
    s.shots++;
    ev({ kind: 'cue', id: 'weapon.hammer.laser.fire', x: o.x, y: o.y });
    // `dir` carries the beam's angle in degrees: the view draws the muzzle flare to it.
    ev({ kind: 'vfx', id: 'laser.fire', x: o.x, y: o.y, dir: (Math.atan2(uy, ux) * 180) / Math.PI });
    if (stone) ev({ kind: 'vfx', id: 'laser.stone', x: x1, y: y1, dir: ux >= 0 ? 1 : -1 });
    ev({ kind: 'shake', trauma });
    if (stop > 0) ev({ kind: 'hitstop', ticks: stop });
  };

  const start = (input: PlayerInput): void => {
    const hasAim = Number.isFinite(input.aimX) && Number.isFinite(input.aimY);
    if (hasAim) p.facing = input.aimX! >= nilX() ? 1 : -1;
    host.cancelSwing();
    host.pose(LASER.pose);
    s.charge = { tick: 0, tx: hasAim ? input.aimX! : null, ty: hasAim ? input.aimY! : null };
    const o = head();
    ev({ kind: 'cue', id: 'weapon.hammer.laser.charge', x: o.x, y: o.y });
    ev({ kind: 'vfx', id: 'laser.charge', x: o.x, y: o.y, dir: p.facing });
  };

  return {
    state: s,
    step(input) {
      if (!enabled) return;
      if (input.special) s.buffer = COMBAT.bufferTicks;
      else if (s.buffer > 0) s.buffer--;
      if (s.beam && ++s.beam.tick >= LASER.life) s.beam = null;
      if (s.charge) {
        if (input.special) s.buffer = 0;
        // A hit that knocks him back drops the charge (the cooldown is not spent).
        if (p.knock > 0) {
          s.charge = null;
          return;
        }
        if (++s.charge.tick >= LASER.charge) fire(s.charge);
        return;
      }
      if (s.cd > 0) {
        if (input.special && s.cd > COMBAT.bufferTicks) {
          s.buffer = 0;
          ev({ kind: 'cue', id: 'weapon.hammer.laser.denied' });
          ev({ kind: 'vfx', id: 'laser.denied', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        if (--s.cd === 0 && s.buffer === 0) {
          ev({ kind: 'cue', id: 'weapon.hammer.laser.ready' });
          ev({ kind: 'vfx', id: 'laser.ready', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        return;
      }
      if (s.buffer > 0 && host.canAct()) {
        s.buffer = 0;
        start(input);
      }
    },
    hold(input) {
      if (enabled && input.special) s.buffer = COMBAT.bufferTicks;
    },
    slot() {
      if (!enabled) return { state: 'unclaimed', cooldown: 0, secs: 0 };
      if (s.charge) return { state: 'cooling', cooldown: 1, secs: Math.ceil(specialCooldown(run, LASER.cooldown) / TICK_HZ) };
      if (s.cd > 0) return { state: 'cooling', cooldown: s.cd / specialCooldown(run, LASER.cooldown), secs: Math.ceil(s.cd / TICK_HZ) };
      return { state: 'ready', cooldown: 0, secs: 0 };
    },
    hashString() {
      const b = s.beam;
      return `${s.cd},${s.shots}|${s.charge ? s.charge.tick : '-'}|${b ? `${b.tick},${b.hits}` : '-'}`;
    },
  };
}
