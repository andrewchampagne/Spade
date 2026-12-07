/**
 * The weapon runtime (DESIGN_BIBLE §7, P2-T06), driven by a `WeaponDef` (+ its hooks): attack buffering, the side
 * chain (index advances when the next side swing starts within `chainWindow` ticks of the last one's end), up and
 * down swings, startup/active/recovery timing scaled by `MoveMods.attackSpeed` (Fenrir), one hit per target per
 * swing through the hittable registry and the damage pipeline (`damage.ts`), pogo off enemies and surfaces, Nil's
 * side-hit recoil, and the feedback events (hit-stop, trauma, sparks, cues).
 *
 * It wraps the controller without editing it: `pre()` runs before `stepPlayer` (it consumes the press and sets the
 * controller's attack fields, so the facing lock and the pogo check keep working), the controller calls
 * `pogoProbe()`, and `post()` resolves hits after movement. The validator keeps the controller's built-in swing. Pure.
 */
import type { HitInfo, PxBox, Rng, RunState, SimEvent, SwingDef, WeaponDef, WeaponHookContext } from '../../schema/index.ts';
import { moveX, SUB } from '../platformer/collide.ts';
import { DT, FEEL, type MoveMods, type PlayerInput, type PlayerState } from '../platformer/controller.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { COMBAT, WARES } from '../tuning.ts';
import { damageMods, resolveDamage } from './damage.ts';
import { pxBoxToTiles, type HitRegistry, type Hittable, type TileBox } from './hits.ts';

export type SwingKind = 'side' | 'up' | 'down';

export interface SwingState {
  readonly kind: SwingKind;
  /** Chain index for side swings (0 = the first hit). */
  readonly index: number;
  /** The def's swing, timings scaled by attack speed. */
  readonly def: SwingDef;
  /** startup + active + recovery. */
  readonly total: number;
  /** Ticks since the swing started (0 on its first tick). */
  tick: number;
  /** Swing number in this level (1, 2, …). */
  readonly id: number;
  /** Uids this swing has already hit (one hit per target per swing, §7.1). */
  readonly hit: number[];
}

export interface WeaponState {
  readonly id: string;
  swing: SwingState | null;
  /** Index of the last side swing. */
  chain: number;
  /** Tick the last side swing ended (−∞ after an up/down swing or a cancel: the chain restarts). */
  lastSideEnd: number;
  /** Ticks a buffered press stays live. */
  buffer: number;
  /** Recoil ticks left and its direction (Nil is pushed toward −dir). */
  recoil: number;
  recoilDir: 1 | -1;
  /** Swings started this level. */
  swings: number;
  /** Hits landed this level (the dummy's counter and tests read it). */
  hitsLanded: number;
  /** The weapon's size (Size Charms, `weaponScale`), refreshed each swing; the view draws its arcs at this size. */
  scale: number;
}

export interface WeaponHost {
  readonly map: TileMap;
  readonly player: PlayerState;
  readonly mods: MoveMods;
  readonly run: RunState;
  readonly hits: HitRegistry;
  /** The level's combat stream (crit rolls). */
  readonly rng: Rng;
  readonly def: WeaponDef;
  /** The level tick. */
  tick(): number;
  event(e: SimEvent): void;
}

export interface WeaponRuntime {
  readonly def: WeaponDef;
  readonly state: WeaponState;
  /** Before the controller: buffers the press and starts a swing when Nil can act; returns the controller's input. */
  pre(input: PlayerInput, canAct: boolean): PlayerInput;
  /** The controller's `pogoProbe` (true while an active down swing overlaps a pogo-able hittable or a spike). */
  pogoProbe(): boolean;
  /** The controller pogoed this tick: applies the weapon's pogo speed (never below the base off surfaces). */
  onPogo(): void;
  /** After the controller: recoil, lunge, and hit resolution. */
  post(): void;
  /** The live hitbox (full-grid tiles), or null outside the active window. */
  activeBox(): TileBox | null;
  /** Hurt, respawn, dash: drops the swing (and the buffered press unless `keepBuffer`); the chain restarts. */
  cancel(keepBuffer?: boolean): void;
}

export const swingTicks = (s: SwingDef): number => s.startup + s.active + s.recovery;

/** §8.2 Fenrir: swing cycles ÷ speed, at least 8 ticks; startup shrinks too, the active window is kept when it fits. */
export function scaleSwing(s: SwingDef, speed: number): SwingDef {
  if (speed === 1) return s;
  const total = Math.max(8, Math.round(swingTicks(s) / speed));
  const startup = Math.min(total - 1, Math.round(s.startup / speed));
  const active = Math.max(1, Math.min(s.active, total - startup));
  return { ...s, startup, active, recovery: Math.max(0, total - startup - active) };
}

/** Size Charms (the user, 2026-12-05): every weapon 15% larger per charm. The view draws its arcs at this size too. */
export function weaponScale(run: Pick<RunState, 'charms'>): number {
  return 1 + Math.max(0, run.charms) * WARES.charmSize;
}

/** Height (px above the feet) a weapon grows about: Nil's hand at chest height. */
export const WEAPON_PIVOT_Y = -12;

/** A swing box grown by `k` about Nil's hand (x from his centre, y about the pivot). */
export function scaleBox(b: PxBox, k: number): PxBox {
  if (k === 1) return b;
  return { x: b.x * k, y: WEAPON_PIVOT_Y + (b.y - WEAPON_PIVOT_Y) * k, w: b.w * k, h: b.h * k };
}

const inActive = (sw: SwingState): boolean => sw.tick >= sw.def.startup && sw.tick < sw.def.startup + sw.def.active;

export function createWeapon(host: WeaponHost): WeaponRuntime {
  const { def, player: p, map, run, hits } = host;
  const s: WeaponState = { id: def.id, swing: null, chain: 0, lastSideEnd: -1e9, buffer: 0, recoil: 0, recoilDir: 1, swings: 0, hitsLanded: 0, scale: weaponScale(run) };
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const found: Hittable[] = [];
  /** Set by the probe: what the pogo struck (null = the controller's own spike check). */
  let pogoSurface: boolean | null = null;
  const hookCtx: WeaponHookContext = {
    heal(hearts) {
      run.hearts = Math.min(run.maxHearts, run.hearts + hearts);
    },
    counters: {},
    emit: (e) => host.event(e),
  };

  const cx = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  const swingBox = (sw: SwingState): TileBox => {
    s.scale = weaponScale(run);
    return pxBoxToTiles(cx(), feet(), sw.kind === 'side' ? p.facing : 1, scaleBox(sw.def.box, s.scale), box);
  };
  const cue = (id: string, x = cx(), y = feet()): void => host.event({ kind: 'cue', id, x, y });

  const spikeIn = (b: TileBox): boolean => {
    for (let ty = Math.floor(b.y0); ty <= Math.floor(b.y1 - 1e-6); ty++)
      for (let tx = Math.floor(b.x0); tx <= Math.floor(b.x1 - 1e-6); tx++) if (map.get(tx, ty) === T.Spike) return true;
    return false;
  };

  const end = (): void => {
    if (s.swing?.kind === 'side') s.lastSideEnd = host.tick();
    s.swing = null;
  };

  const start = (input: PlayerInput): void => {
    const kind: SwingKind = input.up ? 'up' : input.down && !p.grounded ? 'down' : 'side';
    let index = 0;
    let base: SwingDef;
    if (kind === 'side') {
      index = host.tick() - s.lastSideEnd <= def.chainWindow ? (s.chain + 1) % def.chain.length : 0;
      s.chain = index;
      base = def.chain[index]!;
      // Forgiving: a side swing faces the held direction, even on the tick the direction changed.
      const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
      // P2-T16.2: on a wall, the swing goes away from it (as in Hollow Knight), not into the stone.
      if (p.wallSlide !== 0) p.facing = p.wallSlide > 0 ? -1 : 1;
    } else {
      s.lastSideEnd = -1e9;
      base = kind === 'up' ? def.up : def.down;
    }
    const sw = scaleSwing(base, host.mods.attackSpeed);
    const total = swingTicks(sw);
    s.swing = { kind, index, def: sw, total, tick: 0, id: ++s.swings, hit: [] };
    // The controller's fields: it decrements them first thing each tick, hence the +1.
    p.attackDir = kind;
    p.attackActive = sw.startup + sw.active + 1;
    p.attackCooldown = total + 1;
    p.swing++;
    p.pogoed = false;
    cue(kind === 'side' ? `player.slash.${index + 1}` : `player.slash.${kind}`);
  };

  const resolve = (sw: SwingState): void => {
    const b = swingBox(sw);
    hits.overlapping(b, found);
    let stop = 0;
    let trauma = 0;
    let connected = false;
    for (const h of found) {
      if (sw.hit.includes(h.uid)) continue;
      sw.hit.push(h.uid);
      const mods = damageMods({ run, levelTick: host.tick() });
      const roll = mods.critChance > 0 ? host.rng.next() : 1;
      const out = resolveDamage(sw.def.damage, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
      const info: HitInfo = {
        damage: out.damage, source: sw.kind === 'down' ? 'pogo' : 'melee', dir: sw.kind, fromX: cx(), crit: out.crit,
        stagger: sw.def.stagger ?? false, breaksShield: sw.def.breaksShield ?? false, knockback: sw.def.knockback,
      };
      const hb = h.box();
      const sx = (Math.max(b.x0, hb.x0) + Math.min(b.x1, hb.x1)) / 2;
      const sy = (Math.max(b.y0, hb.y0) + Math.min(b.y1, hb.y1)) / 2;
      const r = h.onHit(info);
      connected = true;
      if (r.blocked) {
        cue(`weapon.${def.id}.clang`, sx, sy);
        host.event({ kind: 'vfx', id: 'hit.clang', x: sx, y: sy, dir: p.facing });
        stop = Math.max(stop, sw.def.hitstop);
        continue;
      }
      s.hitsLanded++;
      cue(`weapon.${def.id}.hit`, sx, sy);
      if (r.killed) cue('player.kill', sx, sy);
      host.event({ kind: 'vfx', id: `hit.spark.${sw.kind}`, x: sx, y: sy, dir: p.facing });
      if (out.crit) host.event({ kind: 'vfx', id: 'hit.crit', x: sx, y: sy });
      stop = Math.max(stop, r.killed ? COMBAT.killHitstop : sw.def.hitstop);
      trauma = Math.max(trauma, r.killed ? COMBAT.killTrauma : COMBAT.hitTrauma);
      def.hooks?.onHit?.(r.taken, hookCtx);
    }
    if (connected && sw.kind === 'side') {
      s.recoil = COMBAT.recoilTicks;
      s.recoilDir = p.facing;
    }
    if (stop > 0) host.event({ kind: 'hitstop', ticks: stop });
    if (trauma > 0) host.event({ kind: 'shake', trauma });
  };

  return {
    def,
    state: s,
    pre(input, canAct) {
      const sw = s.swing;
      if (sw && ++sw.tick >= sw.total) end();
      if (input.attackPressed) s.buffer = COMBAT.bufferTicks;
      else if (s.buffer > 0) s.buffer--;
      if (s.buffer > 0 && canAct && !s.swing) {
        s.buffer = 0;
        start(input);
      }
      return input.attackPressed ? { ...input, attackPressed: false } : input;
    },
    pogoProbe() {
      const sw = s.swing;
      if (!sw || sw.kind !== 'down' || !inActive(sw)) return false;
      const b = swingBox(sw);
      const h = hits.pogoAt(b);
      if (h) pogoSurface = h.surface ?? false;
      else if (spikeIn(b)) pogoSurface = true;
      else return false;
      return true;
    },
    onPogo() {
      const own = def.pogo ?? FEEL.pogoVy;
      const v = pogoSurface === false ? own : Math.max(FEEL.pogoVy, own);
      if (v !== FEEL.pogoVy) p.vy = -v;
      pogoSurface = null;
    },
    post() {
      if (s.recoil > 0) {
        s.recoil--;
        moveX(map, p, -s.recoilDir * COMBAT.recoilVx * DT * SUB);
      }
      const sw = s.swing;
      if (!sw || !inActive(sw)) return;
      if (sw.def.lunge) moveX(map, p, (p.facing * sw.def.lunge * SUB) / 16 / sw.def.active);
      resolve(sw);
    },
    activeBox() {
      const sw = s.swing;
      if (!sw || !inActive(sw)) return null;
      const b = swingBox(sw);
      return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
    },
    cancel(keepBuffer = false) {
      s.swing = null;
      s.lastSideEnd = -1e9;
      if (!keepBuffer) s.buffer = 0;
      p.attackActive = 0;
      p.attackCooldown = 0;
    },
  };
}
