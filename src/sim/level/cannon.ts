/**
 * The Shotgun's special, the Cannonball (the user, 2026-12-11: "a special that fires a cannonball style shot that
 * knocks people back"). `L` shoulders the gun (Nil's cast pose), the barrels glow through a short fuse, and a hot iron
 * ball leaves them toward the cursor (no cursor: the way he faces) with a kick that shoves Nil back. It drops a little
 * as it flies and plows through every enemy on its way: one hit each through the §7.1 pipeline, a daze, and a shove
 * that sends it sliding (S full, M half, L and XL not at all; §7.1). It bursts on stone, on a boss, on a blow a shield
 * stops, or at the end of its flight: a shockwave that hits and shoves everything near it the ball did not strike.
 * Light hostile shots in its path are smashed. The cooldown counts from the shot; a level opens with it ready. Only a
 * weapon with `special: 'cannon'` has it. The view reads `state`; effects are `vfx` events (`cannon.*`) and cues
 * (`weapon.shotgun.cannon.*`). Pure: no randomness beyond the crit roll.
 */
import type { HitInfo, RunState, SimEvent, WeaponDef } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerInput, PlayerState } from '../platformer/controller.ts';
import { CANNON, COMBAT, TICK_HZ } from '../tuning.ts';
import { specialCooldown, specialDamage } from '../trophies.ts';
import { weaponScale } from './combat.ts';
import { damageMods, resolveDamage } from './damage.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';
import type { SpecialInfo } from './whirl.ts';

const DT = 1 / TICK_HZ;
/** Trail points kept (one per tick, newest last). */
const TRAIL = 16;
/** The ball never moves more than this many tiles in one step (it cannot skip over a small body). */
const MAX_STEP = 0.2;

/** The ball in flight (full-grid tiles, tiles/s). */
export interface CannonBall {
  x: number;
  y: number;
  /** Where it was at the start of this tick (render interpolation). */
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  /** +1 / −1: the way Nil faced at the shot. */
  readonly dir: 1 | -1;
  /** Ticks since the shot. */
  tick: number;
  /** Turns it has rolled (the view's spin). */
  spin: number;
  /** The weapon's size at the shot (Size Charms). */
  readonly scale: number;
  /** Recent positions, newest last (x, y pairs). */
  readonly trail: number[];
  /** Uids it has struck (one hit each). */
  readonly hit: number[];
}

/** The last burst (the view draws its ring and smoke while it lasts). */
export interface CannonBurst {
  readonly x: number;
  readonly y: number;
  /** Tiles. */
  readonly radius: number;
  /** Ticks since it went off. */
  tick: number;
}

/** The fuse before the shot: where it will go (absolute, tiles; null = ahead). */
export interface CannonCharge {
  tick: number;
  readonly tx: number | null;
  readonly ty: number | null;
}

export interface CannonRuntimeState {
  charge: CannonCharge | null;
  ball: CannonBall | null;
  burst: CannonBurst | null;
  /** Nil's kick: ticks left, the ball's horizontal heading (he is pushed the other way) and how sideways it went (0–1). */
  kick: number;
  kickDir: 1 | -1;
  kickK: number;
  /** Ticks until it can fire again (0 = ready; counted from the shot). */
  cd: number;
  /** A buffered press (forgiving inputs, §1.2). */
  buffer: number;
  /** Shots, enemies struck in flight and bursts, this level (tests, debug). */
  shots: number;
  strikes: number;
  bursts: number;
}

export interface CannonHost {
  readonly run: RunState;
  readonly player: PlayerState;
  readonly hits: HitRegistry;
  readonly def: WeaponDef;
  readonly rng: { next(): number };
  tick(): number;
  event(e: SimEvent): void;
  /** True while Nil may act (in play, not knocked back). */
  canAct(): boolean;
  /** Nil's cast pose for `ticks`. */
  pose(ticks: number): void;
  /** Drops the swing in progress (the shot cancels a swing's recovery). */
  cancelSwing(): void;
  /** Smashes the light hostile shots inside `box`; returns where they were. */
  cut(box: TileBox): { x: number; y: number }[];
  solid(tx: number, ty: number): boolean;
  /** Moves Nil `dx` tiles sideways, stopping at walls (the kick). */
  push(dx: number): void;
}

export interface CannonRuntime {
  readonly state: CannonRuntimeState;
  step(input: PlayerInput): void;
  hold(input: PlayerInput): void;
  slot(): SpecialInfo;
  hashString(): string;
}

export const hasCannon = (def: Pick<WeaponDef, 'special'>): boolean => def.special === 'cannon';

/** The distance from (x, y) to the nearest point of `b` (0 inside). */
const distTo = (b: TileBox, x: number, y: number): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));

export function createCannon(host: CannonHost): CannonRuntime {
  const { player: p, hits, run } = host;
  const enabled = hasCannon(host.def);
  const s: CannonRuntimeState = { charge: null, ball: null, burst: null, kick: 0, kickDir: 1, kickK: 0, cd: 0, buffer: 0, shots: 0, strikes: 0, bursts: 0 };
  const found: Hittable[] = [];
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const ev = (e: SimEvent): void => host.event(e);
  const nilX = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  /** The hand on the gun's grip. */
  const hand = (): { x: number; y: number } => ({ x: nilX() + p.facing * CANNON.ahead, y: feet() - CANNON.height });
  const around = (x: number, y: number, r: number): TileBox => {
    box.x0 = x - r;
    box.y0 = y - r;
    box.x1 = x + r;
    box.y1 = y + r;
    return box;
  };

  /** One blow on `h` (the flight's or the burst's): the daze first (it stops the target), then the hit sets its slide. */
  const blow = (h: Hittable, damage: number, knockback: number, fromX: number): { killed: boolean; blocked: boolean; crit: boolean } => {
    const mods = damageMods({ run, levelTick: host.tick() });
    const roll = mods.critChance > 0 ? host.rng.next() : 1;
    const out = resolveDamage(damage, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
    h.stun?.(CANNON.daze);
    const info: HitInfo = { damage: out.damage, source: 'ability', fromX, crit: out.crit, stagger: true, breaksShield: true, knockback };
    const r = h.onHit(info);
    return { killed: r.killed, blocked: r.blocked ?? false, crit: out.crit };
  };

  /** The burst at (x, y): every hittable in the radius the ball did not strike, and the light shots in it. */
  const burst = (b: CannonBall, x: number, y: number): void => {
    const r = CANNON.blast.radius * b.scale;
    hits.overlapping(around(x, y, r), found);
    let stop = 0;
    for (const h of [...found]) {
      if (b.hit.includes(h.uid) || distTo(h.box(), x, y) > r) continue;
      const hb = h.box();
      const hx = (hb.x0 + hb.x1) / 2;
      const hy = (hb.y0 + hb.y1) / 2;
      const res = blow(h, specialDamage(run, CANNON.blast.damage), CANNON.blast.knockback, x);
      if (res.blocked) continue;
      ev({ kind: 'cue', id: 'weapon.shotgun.cannon.blasthit', x: hx, y: hy });
      if (res.killed) ev({ kind: 'cue', id: 'player.kill', x: hx, y: hy });
      ev({ kind: 'vfx', id: 'cannon.blasthit', x: hx, y: hy, dir: hx >= x ? 1 : -1 });
      if (res.crit) ev({ kind: 'vfx', id: 'hit.crit', x: hx, y: hy });
      stop = Math.max(stop, res.killed ? COMBAT.killHitstop : 3);
    }
    for (const c of host.cut(around(x, y, r))) ev({ kind: 'vfx', id: 'hit.spark.side', x: c.x, y: c.y, dir: b.dir });
    s.ball = null;
    s.burst = { x, y, radius: r, tick: 0 };
    s.bursts++;
    ev({ kind: 'cue', id: 'weapon.shotgun.cannon.burst', x, y });
    // `dir` carries the burst's radius in tiles: the view draws its shockwave to it.
    ev({ kind: 'vfx', id: 'cannon.burst', x, y, dir: r });
    ev({ kind: 'light', x, y, radius: r * 1.6, ticks: 24, color: '#ff9a3a' });
    ev({ kind: 'shake', trauma: CANNON.burstTrauma });
    if (stop > 0) ev({ kind: 'hitstop', ticks: stop });
  };

  /** The ball meets `h` in flight. Returns true when it bursts there (a boss, or a blow a shield stopped). */
  const strike = (b: CannonBall, h: Hittable): boolean => {
    b.hit.push(h.uid);
    const hb = h.box();
    const hx = Math.max(hb.x0, Math.min(hb.x1, b.x));
    const hy = Math.max(hb.y0, Math.min(hb.y1, b.y));
    // The shove goes the way the ball flies (from just behind it), or away from Nil on a shot straight up or down.
    const fromX = Math.abs(b.vx) > 2 ? b.x - Math.sign(b.vx) * 2 : nilX();
    const res = blow(h, specialDamage(run, CANNON.damage), CANNON.knockback, fromX);
    if (res.blocked) {
      ev({ kind: 'cue', id: 'weapon.shotgun.clang', x: hx, y: hy });
      ev({ kind: 'vfx', id: 'hit.clang', x: hx, y: hy, dir: b.dir });
      return true;
    }
    s.strikes++;
    ev({ kind: 'cue', id: 'weapon.shotgun.cannon.hit', x: hx, y: hy });
    if (res.killed) ev({ kind: 'cue', id: 'player.kill', x: hx, y: hy });
    ev({ kind: 'vfx', id: 'cannon.hit', x: hx, y: hy, dir: b.vx >= 0 ? 1 : -1 });
    if (res.crit) ev({ kind: 'vfx', id: 'hit.crit', x: hx, y: hy });
    ev({ kind: 'hitstop', ticks: res.killed ? COMBAT.killHitstop : 4 });
    ev({ kind: 'shake', trauma: res.killed ? COMBAT.killTrauma : COMBAT.hitTrauma * 1.4 });
    return h.boss === true;
  };

  const fly = (b: CannonBall): void => {
    b.prevX = b.x;
    b.prevY = b.y;
    b.tick++;
    b.vy += CANNON.gravity * DT;
    const sp = Math.hypot(b.vx, b.vy);
    b.spin += ((b.vx >= 0 ? 1 : -1) * sp * DT) / (Math.PI * 0.7);
    const n = Math.max(1, Math.ceil((sp * DT) / MAX_STEP));
    const r = CANNON.radius * b.scale;
    for (let i = 0; i < n; i++) {
      const nx = b.x + (b.vx * DT) / n;
      const ny = b.y + (b.vy * DT) / n;
      if (host.solid(Math.floor(nx), Math.floor(ny))) return burst(b, b.x, b.y);
      b.x = nx;
      b.y = ny;
      hits.overlapping(around(b.x, b.y, r), found);
      for (const h of [...found]) {
        if (b.hit.includes(h.uid) || !(h.alive?.() ?? true)) continue;
        if (strike(b, h)) return burst(b, b.x, b.y);
      }
      for (const c of host.cut(around(b.x, b.y, r))) ev({ kind: 'vfx', id: 'hit.spark.side', x: c.x, y: c.y, dir: b.dir });
    }
    b.trail.push(b.x, b.y);
    while (b.trail.length > TRAIL * 2) b.trail.splice(0, 2);
    if (b.tick >= CANNON.life) burst(b, b.x, b.y);
  };

  const fire = (c: CannonCharge): void => {
    const o = hand();
    let dx: number = p.facing;
    let dy = 0;
    if (c.tx !== null && c.ty !== null && Math.hypot(c.tx - o.x, c.ty - o.y) > 0.3) {
      dx = c.tx - o.x;
      dy = c.ty - o.y;
    }
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const x = o.x + ux * CANNON.barrel;
    const y = o.y + uy * CANNON.barrel;
    const ball: CannonBall = {
      x, y, prevX: x, prevY: y, vx: ux * CANNON.speed, vy: uy * CANNON.speed, dir: p.facing, tick: 0, spin: 0,
      scale: weaponScale(run), trail: [x, y], hit: [],
    };
    s.ball = ball;
    s.charge = null;
    s.cd = specialCooldown(run, CANNON.cooldown);
    s.shots++;
    s.kick = CANNON.recoilTicks;
    s.kickDir = ux >= 0 ? 1 : -1;
    s.kickK = Math.abs(ux);
    ev({ kind: 'cue', id: 'weapon.shotgun.cannon.fire', x, y });
    // `dir` carries the shot's angle in degrees: the view aims the muzzle blast along it.
    ev({ kind: 'vfx', id: 'cannon.fire', x, y, dir: (Math.atan2(uy, ux) * 180) / Math.PI });
    ev({ kind: 'light', x, y, radius: 4, ticks: 14, color: '#ffb84a' });
    ev({ kind: 'shake', trauma: CANNON.trauma });
    // Point-blank against stone: it bursts at the muzzle.
    if (host.solid(Math.floor(x), Math.floor(y))) burst(ball, o.x, o.y);
  };

  const start = (input: PlayerInput): void => {
    const hasAim = Number.isFinite(input.aimX) && Number.isFinite(input.aimY);
    if (hasAim) p.facing = input.aimX! >= nilX() ? 1 : -1;
    host.cancelSwing();
    host.pose(CANNON.pose);
    s.charge = { tick: 0, tx: hasAim ? input.aimX! : null, ty: hasAim ? input.aimY! : null };
    const o = hand();
    ev({ kind: 'cue', id: 'weapon.shotgun.cannon.charge', x: o.x, y: o.y });
    ev({ kind: 'vfx', id: 'cannon.charge', x: o.x + p.facing * CANNON.barrel, y: o.y, dir: p.facing });
  };

  return {
    state: s,
    step(input) {
      if (!enabled) return;
      if (input.special) s.buffer = COMBAT.bufferTicks;
      else if (s.buffer > 0) s.buffer--;
      if (s.burst && ++s.burst.tick > CANNON.burstLife) s.burst = null;
      // The kick: eased out, as sideways as the shot went.
      if (s.kick > 0) {
        host.push(-s.kickDir * s.kickK * CANNON.recoil * (s.kick / CANNON.recoilTicks) * DT);
        s.kick--;
      }
      if (s.ball) fly(s.ball);
      if (s.charge) {
        if (input.special) s.buffer = 0;
        // A hit that knocks him back drops the fuse (the cooldown is not spent).
        if (p.knock > 0) {
          s.charge = null;
          return;
        }
        if (++s.charge.tick >= CANNON.charge) fire(s.charge);
        return;
      }
      if (s.cd > 0) {
        if (input.special && s.cd > COMBAT.bufferTicks) {
          s.buffer = 0;
          ev({ kind: 'cue', id: 'weapon.shotgun.cannon.denied' });
          ev({ kind: 'vfx', id: 'cannon.denied', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        if (--s.cd === 0 && s.buffer === 0) {
          ev({ kind: 'cue', id: 'weapon.shotgun.cannon.ready' });
          ev({ kind: 'vfx', id: 'cannon.ready', x: nilX(), y: feet() - 1, dir: p.facing });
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
      if (s.charge) return { state: 'cooling', cooldown: 1, secs: Math.ceil(specialCooldown(run, CANNON.cooldown) / TICK_HZ) };
      if (s.cd > 0) return { state: 'cooling', cooldown: s.cd / specialCooldown(run, CANNON.cooldown), secs: Math.ceil(s.cd / TICK_HZ) };
      return { state: 'ready', cooldown: 0, secs: 0 };
    },
    hashString() {
      const b = s.ball;
      return `${s.cd},${s.shots},${s.strikes},${s.bursts},${s.kick}|${s.charge ? s.charge.tick : '-'}|${b ? `${b.x.toFixed(3)},${b.y.toFixed(3)},${b.hit.length}` : '-'}`;
    },
  };
}
