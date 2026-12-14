/**
 * The void bar (the user, 2026-12-11: "an adreneleing system in this game, where after the user takes damage or hits
 * enemies enough times the bar fills up with void energy, and the user can press a activatable button (x) to unleash
 * it, which gives them a devilish voidly glow on nil, and they become immune for 15 seconds while the bar goes down,
 * and they gain two new attacks"). The bar is the run's (`run.rage`, 0–1, kept between levels): a hit that costs Nil
 * hearts adds `RAGE.perHit` (5%), every point of damage he deals an enemy or boss `RAGE.perDamage` (0.1%) (the user:
 * "make a damage hit raise the bar by around 5 percent, and have every 1 point of damage you deal raise the bar by 0.1
 * percent"). Full, X unleashes it: a roar that shoves everything near him away, then `RAGE.ticks` (15 s) untouchable
 * while the bar drains (it empties at the unleash; `state.left` drains, and the bar does not fill meanwhile), with
 *  - the claws (the attack key, held for a stream): fiery void slashes from alternate hands, each tearing everything
 *    within `claw.radius` of a point just ahead of him (above him with up, below him with down in the air);
 *  - the void beam (the special key, every 3 s): his hands rise and gather for `beam.charge` while he aims (the
 *    cursor; Sova's Hunter's Fury), then a huge beam leaves them through stone and every target on its line, each once.
 * His weapon and its special rest meanwhile (the sim strips their keys). Pure; the view reads `state` and `run.rage`;
 * effects are `vfx` events (`rage.*`) and cues (`rage.*`).
 */
import type { HitInfo, RunState, SimEvent } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { MoveMods, PlayerInput, PlayerState } from '../platformer/controller.ts';
import { COMBAT, RAGE } from '../tuning.ts';
import { damageMods, resolveDamage } from './damage.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';
import type { PoseClip } from './nil.ts';

/** The beam's step along its line (tiles). */
const STEP = 0.25;
/** The bar counts as full from here (sums of 5% steps land a hair under 1). */
const FULL = 0.9999;

/** One claw: its centre is fixed relative to Nil's chest when it starts. */
export interface RageClaw {
  /** Ticks since it started. */
  tick: number;
  /** startup + active + recovery (shortened by attack speed). */
  readonly total: number;
  /** The hand it comes from (0 / 1, alternating): the view mirrors the slash. */
  readonly hand: 0 | 1;
  /** Its centre from Nil's chest (tiles). */
  readonly dx: number;
  readonly dy: number;
  readonly dir: 1 | -1;
  /** Uids it has torn (one hit each). */
  readonly hit: number[];
}

/** The beam: gathering at his hands, then on screen. */
export interface RageBeam {
  phase: 'charge' | 'fire';
  /** Ticks in this phase. */
  tick: number;
  /** Where it leaves (his hands) and its unit heading. */
  x: number;
  y: number;
  ux: number;
  uy: number;
  /** Its length once fired (tiles), and the targets it hit. */
  len: number;
  hits: number;
}

export interface RageState {
  /** Unleashed ticks left (0 = not unleashed). */
  left: number;
  /** Ticks since the unleash (the view's roar and fade-in). */
  tick: number;
  claw: RageClaw | null;
  /** The claws' buffered press. */
  buffer: number;
  beam: RageBeam | null;
  /** Ticks until the beam can fire again (counted from the shot). */
  beamCd: number;
  beamBuffer: number;
  /** A press of X that landed during hit-stop. */
  pending: boolean;
  /** Ticks to the next heartbeat cue while unleashed (P4-SFX). */
  beatIn: number;
  /** Unleashes, claws and beams, this level (tests, debug). */
  unleashes: number;
  claws: number;
  beams: number;
}

export interface RageHost {
  readonly run: RunState;
  readonly player: PlayerState;
  readonly mods: MoveMods;
  readonly hits: HitRegistry;
  readonly rng: { next(): number };
  tick(): number;
  event(e: SimEvent): void;
  /** True while Nil may act (in play, not knocked back). */
  canAct(): boolean;
  /** Nil is untouchable for `ticks`. */
  invuln(ticks: number): void;
  pose(clip: PoseClip, ticks: number, rise?: number): void;
  /** Drops the weapon's swing in progress. */
  cancelSwing(): void;
  /** Smashes the light hostile shots inside `box`; returns where they were. */
  cut(box: TileBox): { x: number; y: number }[];
}

export interface RageRuntime {
  readonly state: RageState;
  /** One tick: X, the claws, the beam, the drain. Returns the input the weapon and its special get (theirs stripped while unleashed). */
  step(input: PlayerInput): PlayerInput;
  /** During hit-stop: keeps the presses. */
  hold(input: PlayerInput): void;
  /** True while unleashed. */
  active(): boolean;
  /** True while the beam gathers (Nil stands his ground). */
  rooted(): boolean;
  /** Nil lost hearts to a hit: the bar fills. */
  wounded(): void;
  /** Nil dealt `taken` damage to an enemy or boss: the bar fills. */
  dealt(taken: number): void;
  hashString(): string;
}

/** The keys the weapon and its special do not get while the demon has his hands. */
const strip = (input: PlayerInput): PlayerInput => ({ ...input, attackPressed: false, attackHeld: false, special: false, specialHeld: false });

/** The distance from (x, y) to the nearest point of `b` (0 inside). */
const distTo = (b: TileBox, x: number, y: number): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));

export function createRage(host: RageHost): RageRuntime {
  const { player: p, hits, run } = host;
  const C = RAGE.claw;
  const B = RAGE.beam;
  const s: RageState = { left: 0, tick: 0, claw: null, buffer: 0, beam: null, beamCd: 0, beamBuffer: 0, pending: false, beatIn: 0, unleashes: 0, claws: 0, beams: 0 };
  const found: Hittable[] = [];
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const ev = (e: SimEvent): void => host.event(e);
  const nilX = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  const chest = (): number => feet() - 1;
  const around = (x: number, y: number, r: number): TileBox => {
    box.x0 = x - r;
    box.y0 = y - r;
    box.x1 = x + r;
    box.y1 = y + r;
    return box;
  };
  /** His raised hands: where the beam leaves. */
  const hands = (): { x: number; y: number } => ({ x: nilX() + p.facing * 0.55, y: feet() - 1.7 });

  const gain = (amount: number): void => {
    if (s.left > 0 || amount <= 0) return;
    const was = run.rage ?? 0;
    let now = Math.min(1, was + amount);
    if (now >= FULL) now = 1;
    run.rage = now;
    if (was < 1 && now >= 1) {
      ev({ kind: 'cue', id: 'rage.full', x: nilX(), y: chest() });
      ev({ kind: 'vfx', id: 'rage.full', x: nilX(), y: chest(), dir: p.facing });
    }
  };

  /** One blow through the pipeline. */
  const blow = (h: Hittable, damage: number, knockback: number, fromX: number, source: HitInfo['source']): { taken: boolean; killed: boolean; crit: boolean } => {
    const mods = damageMods({ run, levelTick: host.tick() });
    const roll = mods.critChance > 0 ? host.rng.next() : 1;
    const out = resolveDamage(damage, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
    const r = h.onHit({ damage: out.damage, source, dir: 'side', fromX, crit: out.crit, stagger: true, breaksShield: true, knockback });
    return { taken: !r.blocked, killed: r.killed, crit: out.crit };
  };

  const unleash = (): void => {
    s.left = RAGE.ticks;
    s.beatIn = RAGE.firstBeat;
    s.tick = 0;
    s.unleashes++;
    s.claw = null;
    s.beam = null;
    s.beamCd = 0;
    // The bar empties into him: `left` drains in its place (a level left mid-unleash keeps nothing).
    run.rage = 0;
    host.invuln(RAGE.ticks + RAGE.grace);
    host.cancelSwing();
    host.pose('castR', 40, 10);
    const x = nilX();
    const y = chest();
    // The roar: everything near him is stung and shoved away.
    hits.overlapping(around(x, y, RAGE.roarRadius), found);
    for (const h of [...found]) {
      if (h.surface || h.hp === undefined || !(h.alive?.() ?? true) || distTo(h.box(), x, y) > RAGE.roarRadius) continue;
      const hb = h.box();
      const res = blow(h, RAGE.roarDamage, RAGE.roarKnockback, x, 'ability');
      if (res.taken) ev({ kind: 'vfx', id: 'rage.roar.hit', x: (hb.x0 + hb.x1) / 2, y: (hb.y0 + hb.y1) / 2, dir: (hb.x0 + hb.x1) / 2 >= x ? 1 : -1 });
    }
    for (const c of host.cut(around(x, y, RAGE.roarRadius))) ev({ kind: 'vfx', id: 'hit.spark.side', x: c.x, y: c.y, dir: p.facing });
    ev({ kind: 'cue', id: 'rage.unleash', x, y });
    ev({ kind: 'vfx', id: 'rage.unleash', x, y, dir: p.facing });
    ev({ kind: 'light', x, y, radius: 9, ticks: 60, color: '#b04cff' });
    ev({ kind: 'shake', trauma: 1 });
    ev({ kind: 'hitstop', ticks: RAGE.roarHitstop });
  };

  const end = (): void => {
    s.left = 0;
    s.claw = null;
    s.beam = null;
    run.rage = 0;
    ev({ kind: 'cue', id: 'rage.end', x: nilX(), y: chest() });
    ev({ kind: 'vfx', id: 'rage.end', x: nilX(), y: chest(), dir: p.facing });
  };

  const startClaw = (input: PlayerInput): void => {
    const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
    const up = input.up;
    const down = input.down && !p.grounded;
    const total = Math.max(8, Math.round(C.cycle / Math.max(0.1, host.mods.attackSpeed)));
    const dx = up || down ? p.facing * 0.3 : p.facing * C.reach;
    const dy = up ? -C.reach - 0.4 : down ? C.reach + 0.4 : 0;
    const hand = (s.claws % 2) as 0 | 1;
    s.claw = { tick: 0, total, hand, dx, dy, dir: p.facing, hit: [] };
    s.claws++;
    host.cancelSwing();
    host.pose('castQ', total);
    const x = nilX() + dx;
    const y = chest() + dy;
    ev({ kind: 'cue', id: 'rage.claw', x, y });
    // `dir` carries the facing and the hand: ±1 the first hand, ±2 the other (the view mirrors the slash).
    ev({ kind: 'vfx', id: up ? 'rage.claw.up' : down ? 'rage.claw.down' : 'rage.claw', x, y, dir: p.facing * (hand + 1) });
  };

  /** The claw's active ticks: everything in its disc, once each. */
  const tear = (c: RageClaw): void => {
    const startup = Math.min(C.startup, c.total - 1);
    if (c.tick < startup || c.tick >= startup + C.active) return;
    const x = nilX() + c.dx;
    const y = chest() + c.dy;
    hits.overlapping(around(x, y, C.radius), found);
    let stop = 0;
    let trauma = 0;
    for (const h of [...found]) {
      if (c.hit.includes(h.uid) || distTo(h.box(), x, y) > C.radius) continue;
      c.hit.push(h.uid);
      const hb = h.box();
      const hx = (hb.x0 + hb.x1) / 2;
      const hy = (hb.y0 + hb.y1) / 2;
      const res = blow(h, C.damage, C.knockback, nilX(), 'melee');
      if (!res.taken) {
        ev({ kind: 'cue', id: 'rage.claw.clang', x: hx, y: hy });
        continue;
      }
      ev({ kind: 'cue', id: 'rage.claw.hit', x: hx, y: hy });
      if (res.killed) ev({ kind: 'cue', id: 'player.kill', x: hx, y: hy });
      ev({ kind: 'vfx', id: 'rage.claw.hit', x: hx, y: hy, dir: c.dir });
      if (res.crit) ev({ kind: 'vfx', id: 'hit.crit', x: hx, y: hy });
      stop = Math.max(stop, res.killed ? COMBAT.killHitstop : C.hitstop);
      trauma = Math.max(trauma, res.killed ? COMBAT.killTrauma : COMBAT.hitTrauma * 1.3);
    }
    for (const cut of host.cut(around(x, y, C.radius))) ev({ kind: 'vfx', id: 'hit.spark.side', x: cut.x, y: cut.y, dir: c.dir });
    if (stop > 0) ev({ kind: 'hitstop', ticks: stop });
    if (trauma > 0) ev({ kind: 'shake', trauma });
  };

  /** The beam's heading: toward the cursor, else the way he faces. */
  const aimBeam = (b: RageBeam, input: PlayerInput): void => {
    const o = hands();
    b.x = o.x;
    b.y = o.y;
    if (Number.isFinite(input.aimX) && Number.isFinite(input.aimY)) {
      const dx = input.aimX! - o.x;
      const dy = input.aimY! - o.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.4) {
        b.ux = dx / len;
        b.uy = dy / len;
        if (Math.abs(dx) > 0.2) p.facing = dx > 0 ? 1 : -1;
        return;
      }
    }
    b.ux = p.facing;
    b.uy = 0;
  };

  const startBeam = (input: PlayerInput): void => {
    s.beamBuffer = 0;
    s.claw = null;
    host.cancelSwing();
    const b: RageBeam = { phase: 'charge', tick: 0, x: 0, y: 0, ux: p.facing, uy: 0, len: 0, hits: 0 };
    aimBeam(b, input);
    s.beam = b;
    host.pose('castR', B.charge + 24, 8);
    ev({ kind: 'cue', id: 'rage.beam.charge', x: b.x, y: b.y });
    ev({ kind: 'vfx', id: 'rage.beam.charge', x: b.x, y: b.y, dir: p.facing });
  };

  /** It fires: through stone, the full range, every target its width touches once. */
  const fire = (b: RageBeam): void => {
    const seen = new Set<number>();
    let stop = 0;
    const n = Math.floor(B.range / STEP);
    for (let i = 1; i <= n; i++) {
      const x = b.x + b.ux * i * STEP;
      const y = b.y + b.uy * i * STEP;
      hits.overlapping(around(x, y, B.halfWidth), found);
      for (const h of [...found]) {
        if (seen.has(h.uid)) continue;
        seen.add(h.uid);
        const hb = h.box();
        const hx = (hb.x0 + hb.x1) / 2;
        const hy = Math.max(hb.y0, Math.min(hb.y1, y));
        const res = blow(h, B.damage, B.knockback, b.x, 'ability');
        if (!res.taken) continue;
        b.hits++;
        ev({ kind: 'cue', id: 'rage.beam.hit', x: hx, y: hy });
        if (res.killed) ev({ kind: 'cue', id: 'player.kill', x: hx, y: hy });
        ev({ kind: 'vfx', id: 'rage.beam.hit', x: hx, y: hy, dir: b.ux >= 0 ? 1 : -1 });
        if (res.crit) ev({ kind: 'vfx', id: 'hit.crit', x: hx, y: hy });
        stop = Math.max(stop, res.killed ? COMBAT.killHitstop : 3);
      }
      for (const cut of host.cut(around(x, y, B.halfWidth))) ev({ kind: 'vfx', id: 'hit.spark.side', x: cut.x, y: cut.y, dir: p.facing });
    }
    b.phase = 'fire';
    b.tick = 0;
    b.len = n * STEP;
    s.beamCd = B.cooldown;
    s.beams++;
    ev({ kind: 'cue', id: 'rage.beam.fire', x: b.x, y: b.y });
    // `dir` carries the beam's angle in degrees: the view draws the flare along it.
    ev({ kind: 'vfx', id: 'rage.beam.fire', x: b.x, y: b.y, dir: (Math.atan2(b.uy, b.ux) * 180) / Math.PI });
    ev({ kind: 'light', x: b.x + b.ux * 6, y: b.y + b.uy * 6, radius: 10, ticks: B.life, color: '#a35cf0' });
    ev({ kind: 'shake', trauma: 0.95 });
    ev({ kind: 'hitstop', ticks: Math.max(B.hitstop, stop) });
  };

  return {
    state: s,
    step(input) {
      const pressed = (input.unleash ?? false) || s.pending;
      s.pending = false;
      if (s.left === 0) {
        if (pressed) {
          if ((run.rage ?? 0) >= 1 && host.canAct()) {
            unleash();
            return strip(input);
          }
          if ((run.rage ?? 0) < 1) {
            ev({ kind: 'cue', id: 'rage.denied' });
            ev({ kind: 'vfx', id: 'rage.denied', x: nilX(), y: chest(), dir: p.facing });
          }
        }
        return input;
      }
      s.tick++;
      if (--s.left <= 0) {
        end();
        return input;
      }
      // The heartbeat under the rush, quicker as it drains out.
      if (--s.beatIn <= 0) {
        s.beatIn = s.left <= RAGE.fastLast ? RAGE.beatFast : RAGE.beat;
        ev({ kind: 'cue', id: 'rage.heartbeat', x: nilX(), y: chest() });
      }
      // The claws: a press or a held key keeps them coming.
      if (input.attackPressed || input.attackHeld) s.buffer = COMBAT.bufferTicks;
      else if (s.buffer > 0) s.buffer--;
      if (s.claw && ++s.claw.tick >= s.claw.total) s.claw = null;
      if (s.claw) tear(s.claw);
      // The beam.
      if (input.special) s.beamBuffer = COMBAT.bufferTicks;
      else if (s.beamBuffer > 0) s.beamBuffer--;
      if (s.beamCd > 0 && --s.beamCd === 0) {
        ev({ kind: 'cue', id: 'rage.beam.ready' });
        ev({ kind: 'vfx', id: 'rage.beam.ready', x: nilX(), y: chest(), dir: p.facing });
      }
      const b = s.beam;
      if (b) {
        b.tick++;
        if (b.phase === 'charge') {
          // A blow cannot knock him back while he is untouchable; he aims until it fires.
          aimBeam(b, input);
          if (b.tick >= B.charge) fire(b);
        } else if (b.tick >= B.life) s.beam = null;
      } else if (s.beamBuffer > 0 && s.beamCd === 0 && host.canAct()) startBeam(input);
      const gathering = s.beam?.phase === 'charge';
      if (!s.claw && !gathering && s.buffer > 0 && host.canAct()) {
        s.buffer = 0;
        startClaw(input);
        tear(s.claw!);
      }
      return strip(input);
    },
    hold(input) {
      if (input.unleash) s.pending = true;
      if (s.left > 0 && (input.attackPressed || input.attackHeld)) s.buffer = COMBAT.bufferTicks;
      if (s.left > 0 && input.special) s.beamBuffer = COMBAT.bufferTicks;
    },
    active: () => s.left > 0,
    rooted: () => s.left > 0 && s.beam?.phase === 'charge',
    wounded() {
      gain(RAGE.perHit);
    },
    dealt(taken) {
      gain(taken * RAGE.perDamage);
    },
    hashString() {
      const b = s.beam;
      return `${(run.rage ?? 0).toFixed(4)},${s.left},${s.claws},${s.beams},${s.beamCd}|${s.claw ? `${s.claw.tick},${s.claw.hit.length}` : '-'}|${b ? `${b.phase},${b.tick},${b.hits}` : '-'}`;
    },
  };
}
