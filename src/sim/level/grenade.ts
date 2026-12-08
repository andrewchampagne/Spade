/**
 * The Staff's special, the Stun Grenade (the user, 2026-12-08: "a greenish stun grenade that stuns all nearby enemies
 * for 1 second"). `L` lobs a canister from Nil's hand toward the cursor (no cursor: the way he faces); it arcs, bounces,
 * and bursts a moment after it settles, or the instant it touches an enemy. The burst freezes every living enemy in its
 * radius for a second (`Hittable.stun`: bosses and fixtures are not stunned), harmless meanwhile, and does no damage.
 * The cooldown counts from the burst (a level opens with it ready). Only a weapon with `special: 'grenade'` has it.
 * The view reads `state` (the canister, the last burst, who is stunned and for how long); effects are `vfx` events
 * (`grenade.*`) and cues (`weapon.staff.grenade.*`). Pure: no randomness.
 */
import type { RunState, SimEvent, WeaponDef } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerInput, PlayerState } from '../platformer/controller.ts';
import { COMBAT, GRENADE, TICK_HZ } from '../tuning.ts';
import { weaponScale } from './combat.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';
import type { SpecialInfo } from './whirl.ts';

const DT = 1 / TICK_HZ;
/** Trail points kept (one per tick, newest last). */
const TRAIL = 14;

/** The canister in flight (full-grid tiles, tiles/s). */
export interface GrenadeState {
  x: number;
  y: number;
  /** Where it was at the start of this tick (render interpolation). */
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  /** +1 / −1: the way Nil faced at the throw (the tumble's handedness). */
  readonly dir: 1 | -1;
  /** Ticks since the throw. */
  tick: number;
  /** Ticks since it first touched the floor (−1: still airborne). */
  landed: number;
  bounces: number;
  /** Tumble so far (turns). */
  spin: number;
  /** The weapon's size at the throw (Size Charms). */
  readonly scale: number;
  /** Recent positions, newest last (x, y pairs). */
  readonly trail: number[];
}

/** The last burst (the view draws the cloud for as long as the stun lasts). */
export interface BurstState {
  readonly x: number;
  readonly y: number;
  /** Tiles. */
  readonly radius: number;
  /** Ticks since it went off. */
  tick: number;
}

export interface GrenadeRuntimeState {
  /** The canister in flight, or null. */
  grenade: GrenadeState | null;
  /** The last burst, or null once its cloud is gone. */
  burst: BurstState | null;
  /** Enemies under the stun and the ticks it has left. */
  readonly stunned: { uid: number; left: number }[];
  /** Ticks until it can be thrown again (0 = ready; counted from the burst). */
  cd: number;
  /** A buffered press (forgiving inputs, §1.2). */
  buffer: number;
  /** Throws and bursts, this level (tests, debug). */
  throws: number;
  bursts: number;
}

export interface GrenadeHost {
  readonly run: RunState;
  readonly player: PlayerState;
  readonly hits: HitRegistry;
  readonly def: WeaponDef;
  tick(): number;
  event(e: SimEvent): void;
  /** True while Nil may act (in play, not knocked back). */
  canAct(): boolean;
  /** Nil's throw pose for `ticks`. */
  pose(ticks: number): void;
  /** Drops the swing in progress (the throw cancels a swing's recovery). */
  cancelSwing(): void;
  solid(tx: number, ty: number): boolean;
}

export interface GrenadeRuntime {
  readonly state: GrenadeRuntimeState;
  step(input: PlayerInput): void;
  hold(input: PlayerInput): void;
  slot(): SpecialInfo;
  hashString(): string;
}

export const hasGrenade = (def: Pick<WeaponDef, 'special'>): boolean => def.special === 'grenade';

/** The distance from (x, y) to the nearest point of `b` (0 inside). */
const distTo = (b: TileBox, x: number, y: number): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));

export function createGrenade(host: GrenadeHost): GrenadeRuntime {
  const { player: p, hits, run } = host;
  const enabled = hasGrenade(host.def);
  const s: GrenadeRuntimeState = { grenade: null, burst: null, stunned: [], cd: 0, buffer: 0, throws: 0, bursts: 0 };
  const found: Hittable[] = [];
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const ev = (e: SimEvent): void => host.event(e);
  const nilX = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  const hand = (): { x: number; y: number } => ({ x: nilX() + p.facing * GRENADE.ahead, y: feet() - GRENADE.height });
  /** A living enemy this canister would stun (not a boss, not a fixture). */
  const stunnable = (h: Hittable): boolean => h.stun !== undefined && !h.boss && !h.surface;

  const cast = (input: PlayerInput): void => {
    const hasAim = Number.isFinite(input.aimX) && Number.isFinite(input.aimY);
    if (hasAim) p.facing = input.aimX! >= nilX() ? 1 : -1;
    const o = hand();
    // Where it should land: the cursor, at most `reach` away; without one, a lob ahead.
    let dx = hasAim ? input.aimX! - o.x : p.facing * 5.5;
    let dy = hasAim ? input.aimY! - o.y : 0.4;
    const len = Math.hypot(dx, dy);
    if (len > GRENADE.reach) {
      dx *= GRENADE.reach / len;
      dy *= GRENADE.reach / len;
    }
    // A throw that stays on the hand's side of Nil is still an arc ahead of him.
    if (Math.sign(dx) !== p.facing && Math.abs(dx) < 0.6) dx = p.facing * 0.6;
    const T = Math.max(GRENADE.minFlight, Math.min(GRENADE.maxFlight, Math.hypot(dx, dy) / GRENADE.speed));
    host.cancelSwing();
    host.pose(GRENADE.pose);
    s.grenade = {
      x: o.x, y: o.y, prevX: o.x, prevY: o.y, vx: dx / T, vy: (dy - 0.5 * GRENADE.gravity * T * T) / T,
      dir: p.facing, tick: 0, landed: -1, bounces: 0, spin: 0, scale: weaponScale(run), trail: [o.x, o.y],
    };
    s.throws++;
    ev({ kind: 'cue', id: 'weapon.staff.grenade.throw', x: o.x, y: o.y });
    ev({ kind: 'vfx', id: 'grenade.throw', x: o.x, y: o.y, dir: p.facing });
  };

  /** The burst: every living enemy in the radius is stunned; the canister is spent and the cooldown starts. */
  const burst = (g: GrenadeState): void => {
    const r = GRENADE.radius * g.scale;
    box.x0 = g.x - r;
    box.y0 = g.y - r;
    box.x1 = g.x + r;
    box.y1 = g.y + r;
    hits.overlapping(box, found);
    let n = 0;
    for (const h of [...found]) {
      if (!stunnable(h) || distTo(h.box(), g.x, g.y) > r) continue;
      if (!h.stun!(GRENADE.stun)) continue;
      n++;
      const b = h.box();
      const entry = s.stunned.find((e) => e.uid === h.uid);
      if (entry) entry.left = GRENADE.stun;
      else s.stunned.push({ uid: h.uid, left: GRENADE.stun });
      ev({ kind: 'vfx', id: 'grenade.stun', x: (b.x0 + b.x1) / 2, y: b.y0, dir: 1 });
    }
    s.grenade = null;
    s.burst = { x: g.x, y: g.y, radius: r, tick: 0 };
    s.cd = GRENADE.cooldown;
    s.bursts++;
    ev({ kind: 'cue', id: n > 0 ? 'weapon.staff.grenade.burst' : 'weapon.staff.grenade.dud', x: g.x, y: g.y });
    // `dir` carries the burst's radius in tiles: the view draws its rings and cloud to it.
    ev({ kind: 'vfx', id: 'grenade.burst', x: g.x, y: g.y, dir: r });
    ev({ kind: 'light', x: g.x, y: g.y, radius: r * 1.3, ticks: GRENADE.stun / 2, color: '#7dffa8' });
    ev({ kind: 'shake', trauma: GRENADE.trauma });
    if (n > 0) ev({ kind: 'hitstop', ticks: 3 });
  };

  const fly = (g: GrenadeState): void => {
    g.prevX = g.x;
    g.prevY = g.y;
    g.tick++;
    g.vy += GRENADE.gravity * DT;
    // X first: a wall turns it back.
    const nx = g.x + g.vx * DT;
    if (host.solid(Math.floor(nx), Math.floor(g.y))) {
      if (Math.abs(g.vx) > 3) ev({ kind: 'cue', id: 'weapon.staff.grenade.bounce', x: g.x, y: g.y });
      g.vx = -g.vx * GRENADE.bounce;
      g.bounces++;
    } else g.x = nx;
    const ny = g.y + g.vy * DT;
    if (host.solid(Math.floor(g.x), Math.floor(ny))) {
      if (g.vy > 0) {
        // The floor: snap to its top, keep a little of the speed, roll.
        g.y = Math.floor(ny) - 0.02;
        if (g.vy > 4) {
          ev({ kind: 'cue', id: 'weapon.staff.grenade.bounce', x: g.x, y: g.y });
          ev({ kind: 'vfx', id: 'grenade.bounce', x: g.x, y: g.y, dir: g.vx >= 0 ? 1 : -1 });
        }
        g.vy = g.vy > 3.5 ? -g.vy * GRENADE.bounce : 0;
        g.vx *= GRENADE.roll;
        g.bounces++;
        if (g.landed < 0) g.landed = 0;
      } else g.vy = -g.vy * GRENADE.bounce;
    } else g.y = ny;
    // Rolling on the floor it slows fast: it settles where it lands.
    if (g.landed >= 0) g.vx *= 0.94;
    g.spin += (g.vx * g.dir > 0 ? 1 : -1) * Math.min(1, 0.4 + Math.hypot(g.vx, g.vy) / 25) * 0.07;
    g.trail.push(g.x, g.y);
    while (g.trail.length > TRAIL * 2) g.trail.splice(0, 2);
    if (g.landed >= 0 && ++g.landed >= GRENADE.settle) return burst(g);
    if (g.tick >= GRENADE.fuse) return burst(g);
    // It bursts on touching an enemy.
    const tr = GRENADE.trigger * g.scale;
    box.x0 = g.x - tr;
    box.y0 = g.y - tr;
    box.x1 = g.x + tr;
    box.y1 = g.y + tr;
    hits.overlapping(box, found);
    if (found.some(stunnable)) burst(g);
  };

  return {
    state: s,
    step(input) {
      if (!enabled) return;
      // The stun's bookkeeping: who is still frozen (a dead or gone enemy drops out), and the cloud's age.
      for (let i = s.stunned.length - 1; i >= 0; i--) {
        const e = s.stunned[i]!;
        const h = hits.get(e.uid);
        if (--e.left <= 0 || !h || !(h.alive?.() ?? true)) s.stunned.splice(i, 1);
      }
      if (s.burst && ++s.burst.tick > GRENADE.stun) s.burst = null;
      if (input.special) s.buffer = COMBAT.bufferTicks;
      else if (s.buffer > 0) s.buffer--;
      if (s.grenade) {
        // A press while it flies is not remembered past the burst: it would throw on the burst tick.
        if (input.special) s.buffer = 0;
        fly(s.grenade);
        return;
      }
      if (s.cd > 0) {
        if (input.special && s.cd > COMBAT.bufferTicks) {
          s.buffer = 0;
          ev({ kind: 'cue', id: 'weapon.staff.grenade.denied' });
          ev({ kind: 'vfx', id: 'grenade.denied', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        if (--s.cd === 0 && s.buffer === 0) {
          ev({ kind: 'cue', id: 'weapon.staff.grenade.ready' });
          ev({ kind: 'vfx', id: 'grenade.ready', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        return;
      }
      if (s.buffer > 0 && host.canAct()) {
        s.buffer = 0;
        cast(input);
      }
    },
    hold(input) {
      if (enabled && input.special) s.buffer = COMBAT.bufferTicks;
    },
    slot() {
      if (!enabled) return { state: 'unclaimed', cooldown: 0, secs: 0 };
      if (s.grenade) return { state: 'cooling', cooldown: 1, secs: Math.ceil(GRENADE.cooldown / TICK_HZ) };
      if (s.cd > 0) return { state: 'cooling', cooldown: s.cd / GRENADE.cooldown, secs: Math.ceil(s.cd / TICK_HZ) };
      return { state: 'ready', cooldown: 0, secs: 0 };
    },
    hashString() {
      const g = s.grenade;
      return `${s.cd},${s.throws},${s.bursts}|${g ? `${g.x.toFixed(3)},${g.y.toFixed(3)},${g.bounces}` : '-'}|${s.stunned.map((e) => `${e.uid}:${e.left}`).join(',')}`;
    },
  };
}
