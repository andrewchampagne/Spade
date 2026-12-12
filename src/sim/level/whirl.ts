/**
 * The Edge's special, the Whirling Blade (the user, 2026-12-08: "a sweeping, whirling looking projectile ... good
 * haptics ... 3 second cooldown, 2 damage, about as big as the character, an explosive area damage on impact"). `L`
 * throws a spinning crescent from Nil's hand in the way he faces: it flies fast, slows, hangs a breath and swoops back
 * to his hand along a curve (it leaves 70° off the straight line home, then steers in), grinding every hittable it
 * crosses for 6 (the same target again every 0.18 s; the user, 2026-12-08: 3x the damage, ticking 2/3 as often). The first impact of each leg, out and back (a wall counts), bursts
 * in an area for 6 to everything in it, shoves it away from the centre and cuts light hostile shots; the blade flies on.
 * Catching it starts the 3 s cooldown (a level opens with it ready). Every hit goes through the §7.1 pipeline
 * (crits, the bonus bucket). Only a weapon with `special: 'whirl'` has it. The view reads `state`; effects are `vfx`
 * events (`whirl.*`) and cues (`weapon.edge.whirl.*`). Pure: no randomness at all.
 */
import type { HitInfo, RunState, Rng, SimEvent, WeaponDef } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerInput, PlayerState } from '../platformer/controller.ts';
import { COMBAT, TICK_HZ, WHIRL } from '../tuning.ts';
import { specialCooldown, specialDamage } from '../trophies.ts';
import { weaponScale } from './combat.ts';
import { damageMods, resolveDamage } from './damage.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';

const DT = 1 / TICK_HZ;
/** Trail points kept (one per tick, newest last): the view draws the ribbon from them. */
const TRAIL = 22;

export type WhirlPhase = 'out' | 'hang' | 'back';

/** The blade in flight (full-grid tiles, tiles/s). */
export interface WhirlState {
  x: number;
  y: number;
  /** Where it was at the start of this tick (render interpolation). */
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  phase: WhirlPhase;
  /** +1 / −1: the way Nil faced at the throw (the spin's handedness). */
  readonly dir: 1 | -1;
  /** Ticks since the throw, and the hang's ticks left. */
  tick: number;
  hang: number;
  /** The weapon's size at the throw (Size Charms): the radius and the blast grow with it, the view draws at it. */
  readonly scale: number;
  /** The leg's blast is still to go off (reset at the turn). */
  armed: boolean;
  /** Grind hits and blasts so far (tests, debug). */
  hits: number;
  blasts: number;
  /** Frames of spin so far (advances with speed; the view picks its frame from it). */
  spin: number;
  /** Targets hit and the tick each may be hit again. */
  readonly again: { uid: number; at: number }[];
  /** Recent positions, newest last (x, y pairs). */
  readonly trail: number[];
}

export interface WhirlRuntimeState {
  /** The blade in flight, or null. */
  whirl: WhirlState | null;
  /** Ticks until it can be thrown again (0 = ready; counted from the catch). */
  cd: number;
  /** A buffered press (forgiving inputs, §1.2). */
  buffer: number;
  /** Throws, this level. */
  throws: number;
}

/** What the HUD shows (the same shape as an ability slot). */
export interface SpecialInfo {
  readonly state: 'unclaimed' | 'ready' | 'cooling';
  /** Fraction still to go (1 = just thrown or in flight, 0 = ready). */
  readonly cooldown: number;
  readonly secs: number;
}

export interface WhirlHost {
  readonly run: RunState;
  readonly player: PlayerState;
  readonly hits: HitRegistry;
  readonly def: WeaponDef;
  /** The level's combat stream (crit rolls). */
  readonly rng: Rng;
  tick(): number;
  event(e: SimEvent): void;
  /** True while Nil may act (in play, not knocked back). */
  canAct(): boolean;
  /** Nil's throw pose for `ticks`. */
  pose(ticks: number): void;
  /** Drops the swing in progress (the throw cancels a swing's recovery). */
  cancelSwing(): void;
  /** Cuts the light hostile shots inside `box`; returns their centres. */
  cut(box: TileBox): { x: number; y: number }[];
  solid(tx: number, ty: number): boolean;
}

export interface WhirlRuntime {
  readonly state: WhirlRuntimeState;
  /** One tick (after Nil's): the press, the throw, the flight, the grind, the blasts, the catch, the cooldown. */
  step(input: PlayerInput): void;
  /** During hit-stop: remembers the press so it lands on the first tick after it. */
  hold(input: PlayerInput): void;
  /** The HUD slot. */
  slot(): SpecialInfo;
  /** For the sim's determinism hash. */
  hashString(): string;
}

export const hasWhirl = (def: Pick<WeaponDef, 'special'>): boolean => def.special === 'whirl';

/** The slot of a run with no level (the table): ready if the weapon has the special. */
export const idleSpecial = (weapon: string): SpecialInfo =>
  weapon === 'edge' || weapon === 'staff' || weapon === 'hammer' || weapon === 'shotgun' || weapon === 'cards'
    ? { state: 'ready', cooldown: 0, secs: 0 }
    : { state: 'unclaimed', cooldown: 0, secs: 0 };

const centre = (b: TileBox): { x: number; y: number } => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });

/** The distance from (x, y) to the nearest point of `b` (0 inside). */
const distTo = (b: TileBox, x: number, y: number): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));

export function createWhirl(host: WhirlHost): WhirlRuntime {
  const { player: p, hits, run } = host;
  const enabled = hasWhirl(host.def);
  const s: WhirlRuntimeState = { whirl: null, cd: 0, buffer: 0, throws: 0 };
  const found: Hittable[] = [];
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const ev = (e: SimEvent): void => host.event(e);
  const nilX = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  /** Nil's hand: where the blade leaves and where it is caught. */
  const hand = (): { x: number; y: number } => ({ x: nilX() + p.facing * 0.35, y: feet() - WHIRL.height });

  /** One hit through the §7.1 pipeline; returns what the target reported. */
  const strike = (h: Hittable, base: number, fromX: number, knockback: number): { killed: boolean; taken: number; blocked: boolean; crit: boolean } => {
    const mods = damageMods({ run, levelTick: host.tick() });
    const roll = mods.critChance > 0 ? host.rng.next() : 1;
    const out = resolveDamage(base, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
    const info: HitInfo = { damage: out.damage, source: 'ability', fromX, crit: out.crit, stagger: false, breaksShield: false, knockback };
    const r = h.onHit(info);
    return { killed: r.killed, taken: r.taken, blocked: r.blocked ?? false, crit: out.crit };
  };

  const cast = (input: PlayerInput): void => {
    // It flies at the cursor (the user: it follows the cursor, not the way Nil moves); no cursor: the way he faces.
    const hasAim = Number.isFinite(input.aimX) && Number.isFinite(input.aimY);
    if (hasAim) p.facing = input.aimX! >= nilX() ? 1 : -1;
    const o = hand();
    const dir = p.facing;
    let ux: number = dir;
    let uy = 0;
    if (hasAim) {
      const dx = input.aimX! - o.x;
      const dy = input.aimY! - o.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.3) {
        ux = dx / len;
        uy = dy / len;
      }
    }
    host.cancelSwing();
    host.pose(WHIRL.pose);
    const k = weaponScale(run);
    s.whirl = {
      x: o.x + ux * WHIRL.ahead * 0.4, y: o.y + uy * WHIRL.ahead * 0.4, prevX: o.x, prevY: o.y, vx: ux * WHIRL.speed, vy: uy * WHIRL.speed, phase: 'out', dir,
      tick: 0, hang: 0, scale: k, armed: true, hits: 0, blasts: 0, spin: 0, again: [], trail: [o.x, o.y],
    };
    s.throws++;
    ev({ kind: 'cue', id: 'weapon.edge.whirl.cast', x: o.x, y: o.y });
    ev({ kind: 'vfx', id: 'whirl.cast', x: o.x, y: o.y, dir });
  };

  /** The blast: area damage in a circle, the shove, the light shots cut; the beat and the effect. */
  const blast = (w: WhirlState): void => {
    w.armed = false;
    w.blasts++;
    const r = WHIRL.blast.radius * w.scale;
    box.x0 = w.x - r;
    box.y0 = w.y - r;
    box.x1 = w.x + r;
    box.y1 = w.y + r;
    hits.overlapping(box, found);
    let killed = false;
    for (const h of [...found]) {
      if (distTo(h.box(), w.x, w.y) > r) continue;
      const out = strike(h, specialDamage(run, WHIRL.blast.damage), w.x, WHIRL.blast.knockback);
      const c = centre(h.box());
      if (out.blocked) continue;
      killed ||= out.killed;
      if (out.killed) ev({ kind: 'cue', id: 'player.kill', x: c.x, y: c.y });
      ev({ kind: 'vfx', id: 'whirl.burn', x: c.x, y: c.y, dir: c.x >= w.x ? 1 : -1 });
      if (out.crit) ev({ kind: 'vfx', id: 'hit.crit', x: c.x, y: c.y });
    }
    const cut = host.cut(box).filter((c) => Math.hypot(c.x - w.x, c.y - w.y) <= r);
    for (const c of cut) ev({ kind: 'vfx', id: 'hit.spark.side', x: c.x, y: c.y, dir: p.facing });
    ev({ kind: 'cue', id: 'weapon.edge.whirl.blast', x: w.x, y: w.y });
    // `dir` carries the blast's radius in tiles: the view draws its rings to it.
    ev({ kind: 'vfx', id: 'whirl.blast', x: w.x, y: w.y, dir: r });
    ev({ kind: 'light', x: w.x, y: w.y, radius: r * 1.8, ticks: 36, color: '#c9b8ff' });
    ev({ kind: 'hitstop', ticks: killed ? COMBAT.killHitstop : WHIRL.blast.hitstop });
    ev({ kind: 'shake', trauma: killed ? COMBAT.killTrauma : WHIRL.blast.trauma });
  };

  /** The grind: every hittable the blade overlaps and has not hit within `rehit`; the first one of a leg arms the blast. */
  const grind = (w: WhirlState): void => {
    const r = WHIRL.radius * w.scale;
    box.x0 = w.x - r;
    box.y0 = w.y - r;
    box.x1 = w.x + r;
    box.y1 = w.y + r;
    for (let i = w.again.length - 1; i >= 0; i--) if (w.again[i]!.at <= w.tick) w.again.splice(i, 1);
    hits.overlapping(box, found);
    let stop = 0;
    let trauma = 0;
    let impact = false;
    for (const h of [...found]) {
      if (distTo(h.box(), w.x, w.y) > r) continue;
      if (w.again.some((a) => a.uid === h.uid)) continue;
      w.again.push({ uid: h.uid, at: w.tick + WHIRL.rehit });
      const out = strike(h, specialDamage(run, WHIRL.damage), w.x, WHIRL.knockback);
      impact = true;
      const c = centre(h.box());
      // The spark where the blade meets the body: on the blade's edge, toward the target.
      const dx = c.x - w.x;
      const dy = c.y - w.y;
      const d = Math.hypot(dx, dy) || 1;
      const sx = w.x + (dx / d) * Math.min(r, d);
      const sy = w.y + (dy / d) * Math.min(r, d);
      if (out.blocked) {
        ev({ kind: 'cue', id: 'weapon.edge.clang', x: sx, y: sy });
        ev({ kind: 'vfx', id: 'hit.clang', x: sx, y: sy, dir: w.dir });
        stop = Math.max(stop, WHIRL.hitstop);
        continue;
      }
      w.hits++;
      ev({ kind: 'cue', id: 'weapon.edge.whirl.hit', x: sx, y: sy });
      if (out.killed) ev({ kind: 'cue', id: 'player.kill', x: sx, y: sy });
      ev({ kind: 'vfx', id: 'whirl.hit', x: sx, y: sy, dir: dx >= 0 ? 1 : -1 });
      if (out.crit) ev({ kind: 'vfx', id: 'hit.crit', x: sx, y: sy });
      stop = Math.max(stop, out.killed ? COMBAT.killHitstop : WHIRL.hitstop);
      trauma = Math.max(trauma, out.killed ? COMBAT.killTrauma : WHIRL.trauma);
    }
    // It also cuts light hostile shots it crosses (like any swing).
    const cut = host.cut(box);
    for (const c of cut) {
      ev({ kind: 'cue', id: 'weapon.edge.hit', x: c.x, y: c.y });
      ev({ kind: 'vfx', id: 'hit.spark.side', x: c.x, y: c.y, dir: w.dir });
      stop = Math.max(stop, COMBAT.cutHitstop);
    }
    if (impact && w.armed) blast(w);
    if (stop > 0) ev({ kind: 'hitstop', ticks: stop });
    if (trauma > 0) ev({ kind: 'shake', trauma });
  };

  /** The turn: the blade stops out (slow, or against a wall) and hangs; the way back re-arms the blast. */
  const turn = (w: WhirlState, wall: boolean): void => {
    w.phase = 'hang';
    w.hang = WHIRL.hang;
    if (wall) {
      // A wall is an impact too: the leg's blast goes off against it, if nothing set it off yet.
      if (w.armed) blast(w);
      ev({ kind: 'vfx', id: 'whirl.wall', x: w.x, y: w.y, dir: w.dir });
    }
    ev({ kind: 'cue', id: 'weapon.edge.whirl.turn', x: w.x, y: w.y });
    ev({ kind: 'vfx', id: 'whirl.turn', x: w.x, y: w.y, dir: w.dir });
  };

  /** The catch: the cooldown starts, Nil's hand takes it back. */
  const catchIt = (w: WhirlState, silent: boolean): void => {
    s.whirl = null;
    s.cd = specialCooldown(run, WHIRL.cooldown);
    if (silent) return;
    const o = hand();
    ev({ kind: 'cue', id: 'weapon.edge.whirl.catch', x: o.x, y: o.y });
    ev({ kind: 'vfx', id: 'whirl.catch', x: o.x, y: o.y, dir: w.dir });
    ev({ kind: 'shake', trauma: 0.12 });
  };

  const fly = (w: WhirlState): void => {
    w.prevX = w.x;
    w.prevY = w.y;
    w.tick++;
    const sp = Math.hypot(w.vx, w.vy);
    if (w.phase === 'out') {
      const k = Math.max(0, sp - WHIRL.decel * DT) / (sp || 1);
      w.vx *= k;
      w.vy *= k;
      const nx = w.x + w.vx * DT;
      const ny = w.y + w.vy * DT;
      if (host.solid(Math.floor(nx), Math.floor(ny))) {
        w.vx = 0;
        w.vy = 0;
        turn(w, true);
      } else {
        w.x = nx;
        w.y = ny;
        if (Math.hypot(w.vx, w.vy) <= WHIRL.hangSpeed) turn(w, false);
      }
    } else if (w.phase === 'hang') {
      w.vx *= 0.9;
      w.vy *= 0.9;
      w.x += w.vx * DT;
      w.y += w.vy * DT;
      if (--w.hang <= 0) {
        // It leaves 70° off the straight line home, on the side that swoops under, and steers in.
        const o = hand();
        const a = Math.atan2(o.y - w.y, o.x - w.x);
        const swing = (WHIRL.backSwing * Math.PI) / 180;
        const h = Math.sin(a + swing) >= Math.sin(a - swing) ? a + swing : a - swing;
        w.vx = Math.cos(h) * WHIRL.backStart;
        w.vy = Math.sin(h) * WHIRL.backStart;
        w.phase = 'back';
        w.armed = true;
      }
    } else {
      const o = hand();
      const dx = o.x - w.x;
      const dy = o.y - w.y;
      const want = Math.atan2(dy, dx);
      const cur = Math.atan2(w.vy, w.vx);
      let t = want - cur;
      while (t > Math.PI) t -= 2 * Math.PI;
      while (t < -Math.PI) t += 2 * Math.PI;
      // The nearer it is, the harder it steers (it cannot orbit forever).
      const max = WHIRL.turn * DT * (1 + 2.5 / Math.max(1, Math.hypot(dx, dy)));
      const a = cur + Math.max(-max, Math.min(max, t));
      const v = Math.min(WHIRL.backMax, Math.max(WHIRL.backStart, sp) + WHIRL.backAccel * DT);
      w.vx = Math.cos(a) * v;
      w.vy = Math.sin(a) * v;
      w.x += w.vx * DT;
      w.y += w.vy * DT;
      if (Math.hypot(o.x - w.x, o.y - w.y) <= WHIRL.catchDist) {
        catchIt(w, false);
        return;
      }
    }
    if (w.tick >= WHIRL.maxLife) {
      catchIt(w, true);
      return;
    }
    w.spin += 0.35 + (0.9 * Math.min(WHIRL.speed, Math.hypot(w.vx, w.vy))) / WHIRL.speed;
    w.trail.push(w.x, w.y);
    while (w.trail.length > TRAIL * 2) w.trail.splice(0, 2);
    grind(w);
  };

  return {
    state: s,
    step(input) {
      if (!enabled) return;
      if (input.special) s.buffer = COMBAT.bufferTicks;
      else if (s.buffer > 0) s.buffer--;
      if (s.whirl) {
        // A press while it flies (or cools) is not remembered past its catch: it would throw on the catch tick.
        if (input.special) s.buffer = 0;
        fly(s.whirl);
        return;
      }
      if (s.cd > 0) {
        // A press in the last moments of the cooldown is remembered (it throws the moment it is ready); an early one is denied.
        if (input.special && s.cd > COMBAT.bufferTicks) {
          s.buffer = 0;
          ev({ kind: 'cue', id: 'weapon.edge.whirl.denied' });
          ev({ kind: 'vfx', id: 'whirl.denied', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        if (--s.cd === 0 && s.buffer === 0) {
          ev({ kind: 'cue', id: 'weapon.edge.whirl.ready' });
          ev({ kind: 'vfx', id: 'whirl.ready', x: nilX(), y: feet() - 1, dir: p.facing });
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
      if (s.whirl) return { state: 'cooling', cooldown: 1, secs: Math.ceil(specialCooldown(run, WHIRL.cooldown) / TICK_HZ) };
      if (s.cd > 0) return { state: 'cooling', cooldown: s.cd / specialCooldown(run, WHIRL.cooldown), secs: Math.ceil(s.cd / TICK_HZ) };
      return { state: 'ready', cooldown: 0, secs: 0 };
    },
    hashString() {
      const w = s.whirl;
      return `${s.cd},${s.throws}|${w ? `${w.x.toFixed(3)},${w.y.toFixed(3)},${w.phase},${w.hits},${w.blasts}` : '-'}`;
    },
  };
}
