/**
 * The weapon runtime (DESIGN_BIBLE §7, P2-T06), driven by a `WeaponDef` (+ its hooks): attack buffering, the side
 * chain (index advances when the next side swing starts within `chainWindow` ticks of the last one's end), up and
 * down swings, startup/active/recovery timing scaled by `MoveMods.attackSpeed` (Fenrir), one hit per target per
 * swing through the hittable registry and the damage pipeline (`damage.ts`), pogo off enemies and surfaces, Nil's
 * side-hit recoil, and the feedback events (hit-stop, trauma, sparks, cues). The Boon of Athena's charge (the user,
 * 2026-12-11) rides here too: for 3 s the next attack that lands deals ×3 with an impact frame, and every hit and
 * shot of that one swing keeps the boost (`empower`, `boosted`).
 *
 * It wraps the controller without editing it: `pre()` runs before `stepPlayer` (it consumes the press and sets the
 * controller's attack fields, so the facing lock and the pogo check keep working), the controller calls
 * `pogoProbe()`, and `post()` resolves hits after movement. The validator keeps the controller's built-in swing. Pure.
 */
import type { HitInfo, PxBox, Rng, RunState, SimEvent, SwingDef, WeaponDef, WeaponHookContext } from '../../schema/index.ts';
import { moveX, SUB } from '../platformer/collide.ts';
import { DT, FEEL, type MoveMods, type PlayerInput, type PlayerState } from '../platformer/controller.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { BOON } from '../boons.ts';
import { COMBAT, WARES } from '../tuning.ts';
import { damageMods, resolveDamage } from './damage.ts';
import { pxBoxToTiles, type HitRegistry, type Hittable, type TileBox } from './hits.ts';
import { createShots, type Shot } from './shots.ts';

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
  /** The cards and missiles in flight (`shots.ts`; the view draws them). */
  readonly shots: Shot[];
  /** The Boon of Athena's charge on the next attack that lands (ticks left of its total, the multiplier), or null. */
  empower: { left: number; readonly total: number; readonly mult: number } | null;
  /** The swing that spent Athena's charge, and its multiplier: every hit and shot of that one swing keeps it. */
  boosted: { readonly swing: number; readonly mult: number } | null;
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
  /** The Boon of Athena: the next attack that lands within `ticks` deals ×`mult`. */
  empower(ticks: number, mult: number): void;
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
    run,
    at: () => ({ x: cx(), y: feet() }),
  };

  const cx = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  /** The cursor as the last press told us (full-grid tiles). */
  let aim: { x: number; y: number } | null = null;
  const shots = createShots({
    run, hits, rng: host.rng, tick: host.tick, event: host.event,
    aim: () => aim,
    solid: (tx, ty) => map.solid(tx, ty),
    scale: () => weaponScale(run),
    landed: (taken, swing, x, y) => {
      s.hitsLanded++;
      if (boostFor(swing) > 1) spend(swing, x, y);
      def.hooks?.onHit?.(taken, hookCtx);
    },
    boost: (swing) => boostFor(swing),
  });
  const s: WeaponState = {
    id: def.id, swing: null, chain: 0, lastSideEnd: -1e9, buffer: 0, recoil: 0, recoilDir: 1, swings: 0, hitsLanded: 0,
    scale: weaponScale(run), shots: shots.state.list, empower: null, boosted: null,
  };
  /** The damage multiplier for a hit of swing `id` (Athena): the one its swing spent, else the live charge, else 1. */
  const boostFor = (id: number): number => (s.boosted?.swing === id ? s.boosted.mult : s.empower ? s.empower.mult : 1);
  /** A hit of swing `id` landed at (x, y): a live Athena charge is spent on it, with the impact frame. */
  const spend = (id: number, x: number, y: number): void => {
    const e = s.empower;
    if (!e) return;
    s.boosted = { swing: id, mult: e.mult };
    s.empower = null;
    host.event({ kind: 'vfx', id: 'boon.athena.impact', x, y, dir: p.facing });
    host.event({ kind: 'cue', id: 'ability.athena.impact', x, y });
    host.event({ kind: 'hitstop', ticks: BOON.athena.hitstop });
    host.event({ kind: 'shake', trauma: 0.75 });
  };
  /** The pipeline's modifiers for a hit of swing `id`, boosted when Athena's charge rides on it. */
  const modsFor = (id: number): ReturnType<typeof damageMods> => {
    const mods = damageMods({ run, levelTick: host.tick() });
    const mult = boostFor(id);
    return mult === 1 ? mods : { ...mods, mult };
  };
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
    // A cursor-homing shot is cast toward the cursor: he turns to face it.
    if (kind === 'side' && (base.shot?.homing?.cursor || base.shot?.aimCursor) && aim) p.facing = aim.x >= cx() ? 1 : -1;
    const sw = scaleSwing(base, host.mods.attackSpeed);
    const total = swingTicks(sw);
    s.swing = { kind, index, def: sw, total, tick: 0, id: ++s.swings, hit: [] };
    // The controller's fields: it decrements them first thing each tick, hence the +1.
    p.attackDir = kind;
    p.attackActive = sw.startup + sw.active + 1;
    p.attackCooldown = total + 1;
    p.swing++;
    p.pogoed = false;
    // The Edge keeps Nil's own slash cues; every other weapon has its own (`weapon.<id>.swing[.up|.down]`).
    if (def.id === 'edge') cue(kind === 'side' ? `player.slash.${index + 1}` : `player.slash.${kind}`);
    else cue(kind === 'side' ? `weapon.${def.id}.swing` : `weapon.${def.id}.swing.${kind}`);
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
      const mods = modsFor(sw.id);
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
      if (mods.mult !== undefined) spend(sw.id, sx, sy);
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


  /** The swing's startup ends: its cards or missiles leave the hand (up and down aim straight; a side swing the way he faces). */
  const release = (sw: SwingState): void => {
    const d = sw.def.shot;
    if (!d) return;
    const k = weaponScale(run);
    const x = cx() + (p.facing * d.muzzle.x * k) / 16;
    const y = feet() + (d.muzzle.y * k) / 16;
    let angle = sw.kind === 'up' ? -Math.PI / 2 : sw.kind === 'down' ? Math.PI / 2 : p.facing > 0 ? 0 : Math.PI;
    // A shot that aims at the cursor leaves from the muzzle toward it (not on a down swing: that is the pogo).
    if (d.aimCursor && aim && sw.kind !== 'down' && Math.hypot(aim.x - x, aim.y - y) > 0.4) angle = Math.atan2(aim.y - y, aim.x - x);
    shots.fire(def.id, d, x, y, angle, p.facing, sw.id);
    // The kick (the Shotgun): a sideways shot shoves Nil back, away from where it went.
    const ax = Math.cos(angle);
    if (d.kick && Math.abs(ax) > 0.3) {
      s.recoil = Math.max(s.recoil, d.kick);
      s.recoilDir = ax > 0 ? 1 : -1;
    }
  };

  /** The blast where the head lands: `damage` to everything in its radius the swing's own box has not already hit. */
  const detonate = (sw: SwingState): void => {
    const bl = sw.def.blast;
    if (!bl) return;
    const k = weaponScale(run);
    const x = cx() + ((sw.kind === 'side' ? p.facing : 1) * bl.x * k) / 16;
    const y = feet() + (bl.y * k) / 16;
    const r = bl.radius * k;
    box.x0 = x - r;
    box.y0 = y - r;
    box.x1 = x + r;
    box.y1 = y + r;
    hits.overlapping(box, found);
    let stop = 0;
    for (const h of [...found]) {
      if (sw.hit.includes(h.uid)) continue;
      const hb = h.box();
      if (Math.hypot(Math.max(hb.x0 - x, 0, x - hb.x1), Math.max(hb.y0 - y, 0, y - hb.y1)) > r) continue;
      const mods = modsFor(sw.id);
      const roll = mods.critChance > 0 ? host.rng.next() : 1;
      const out = resolveDamage(bl.damage, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
      const res = h.onHit({ damage: out.damage, source: 'ability', fromX: x, crit: out.crit, stagger: false, breaksShield: false, knockback: bl.knockback });
      if (res.blocked) continue;
      s.hitsLanded++;
      const cxh = (hb.x0 + hb.x1) / 2;
      const cyh = (hb.y0 + hb.y1) / 2;
      if (mods.mult !== undefined) spend(sw.id, cxh, cyh);
      cue(`weapon.${def.id}.blasthit`, cxh, cyh);
      if (res.killed) cue('player.kill', cxh, cyh);
      host.event({ kind: 'vfx', id: `${def.id}.blasthit`, x: cxh, y: cyh, dir: cxh >= x ? 1 : -1 });
      if (out.crit) host.event({ kind: 'vfx', id: 'hit.crit', x: cxh, y: cyh });
      stop = Math.max(stop, res.killed ? COMBAT.killHitstop : 2);
      def.hooks?.onHit?.(res.taken, hookCtx);
    }
    cue(`weapon.${def.id}.blast`, x, y);
    // `dir` carries the blast's radius in tiles: the view draws its rings to it.
    host.event({ kind: 'vfx', id: `${def.id}.blast`, x, y, dir: r });
    host.event({ kind: 'shake', trauma: 0.3 });
    if (stop > 0) host.event({ kind: 'hitstop', ticks: stop });
  };

  return {
    def,
    state: s,
    pre(input, canAct) {
      aim = Number.isFinite(input.aimX) && Number.isFinite(input.aimY) ? { x: input.aimX!, y: input.aimY! } : null;
      // Athena's charge runs out unspent.
      if (s.empower && --s.empower.left <= 0) {
        s.empower = null;
        host.event({ kind: 'vfx', id: 'boon.athena.fade', x: cx(), y: feet() - 0.75, dir: p.facing });
      }
      const sw = s.swing;
      if (sw && ++sw.tick >= sw.total) end();
      // A held attack throws again the moment the weapon is ready (the Cards), as a fresh press would.
      // A press in a swing's recovery waits for it to end, however long it is (the Hammer's 72 ticks outlast the
      // buffer: an early press was dropped and the next smash felt late, 2026-12-10).
      if (input.attackPressed || (def.autoFire && input.attackHeld)) {
        const left = s.swing && s.swing.tick >= s.swing.def.startup + s.swing.def.active ? s.swing.total - s.swing.tick + 1 : 0;
        s.buffer = Math.max(COMBAT.bufferTicks, left);
      } else if (s.buffer > 0) s.buffer--;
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
      if (sw && inActive(sw)) {
        if (sw.def.lunge) moveX(map, p, (p.facing * sw.def.lunge * SUB) / 16 / sw.def.active);
        resolve(sw);
        // Where the startup ends: the head lands (the blast) and the cards or missiles leave the hand.
        if (sw.tick === sw.def.startup) {
          detonate(sw);
          release(sw);
        }
      }
      shots.step();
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
    empower(ticks, mult) {
      s.empower = { left: ticks, total: ticks, mult };
      s.boosted = null;
    },
  };
}
