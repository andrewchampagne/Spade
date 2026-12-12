/**
 * The Razor Deck's special, the Trump Card (the user, 2026-12-11: "make the card weapon have a special where the user
 * can hold a charge of a card that becomes bigger and bigger (like 3 stages) where the buildup is super big and the
 * release determines the size, blast radius, and damage of the projectile"). Holding `L` lifts one card over Nil's
 * head (castR, held); it swells through three stages (`TRUMP.stages`: at once, 0.55 s, 1.25 s), each with a flare and a
 * jolt, and he walks at `TRUMP.slow` of his speed while it is up (no attacking). Letting go throws it toward the cursor
 * (no cursor: the way he faces): it flies straight, cuts through every enemy on its way (one hit each for the stage's
 * damage, through the §7.1 pipeline and the courts' special-damage trophies) and bursts on stone, on a boss, on a blow a
 * shield stops, or at the end of its flight, in the stage's blast. Held past `TRUMP.maxHold` it throws itself. A blow
 * that knocks Nil back drops the card (nothing is spent); the cooldown counts from the throw. Only a weapon with
 * `special: 'trump'` has it. The view reads `state`; effects are `vfx` events (`trump.*`) and cues
 * (`weapon.cards.trump.*`). Pure: no randomness beyond the crit roll.
 */
import type { HitInfo, RunState, SimEvent, WeaponDef } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerInput, PlayerState } from '../platformer/controller.ts';
import { COMBAT, TICK_HZ, TRUMP } from '../tuning.ts';
import { specialCooldown, specialDamage } from '../trophies.ts';
import { weaponScale } from './combat.ts';
import { damageMods, resolveDamage } from './damage.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';
import type { SpecialInfo } from './whirl.ts';

const DT = 1 / TICK_HZ;
/** Trail points kept (one per tick, newest last). */
const TRAIL = 14;
/** The card never moves more than this many tiles in one step (it cannot skip over a small body). */
const MAX_STEP = 0.2;

/** The card held up: ticks held and the stage reached (0–2). */
export interface TrumpCharge {
  tick: number;
  stage: number;
}

/** The card in flight (full-grid tiles, tiles/s). */
export interface TrumpCard {
  x: number;
  y: number;
  /** Where it was at the start of this tick (render interpolation). */
  prevX: number;
  prevY: number;
  readonly vx: number;
  readonly vy: number;
  /** The stage it was thrown at: its size, damage and blast. */
  readonly stage: number;
  /** +1 / −1: the way Nil faced at the throw. */
  readonly dir: 1 | -1;
  /** Ticks since the throw. */
  tick: number;
  /** The weapon's size at the throw (Size Charms). */
  readonly scale: number;
  /** Recent positions, newest last (x, y pairs). */
  readonly trail: number[];
  /** Uids it has cut (one hit each). */
  readonly hit: number[];
}

/** The last burst (the view draws its rings while it lasts). */
export interface TrumpBurst {
  readonly x: number;
  readonly y: number;
  /** Tiles. */
  readonly radius: number;
  readonly stage: number;
  /** Ticks since it went off. */
  tick: number;
}

export interface TrumpRuntimeState {
  charge: TrumpCharge | null;
  card: TrumpCard | null;
  burst: TrumpBurst | null;
  /** Ticks until it can be lifted again (0 = ready; counted from the throw). */
  cd: number;
  /** A buffered press (forgiving inputs, §1.2). */
  buffer: number;
  /** Throws, enemies cut in flight and bursts, this level (tests, debug). */
  throws: number;
  strikes: number;
  bursts: number;
}

export interface TrumpHost {
  readonly run: RunState;
  readonly player: PlayerState;
  readonly hits: HitRegistry;
  readonly def: WeaponDef;
  readonly rng: { next(): number };
  tick(): number;
  event(e: SimEvent): void;
  /** True while Nil may act (in play, not knocked back). */
  canAct(): boolean;
  /** Nil lifts the card (`lift`: castR, risen over `TRUMP.raise` and held `ticks`) or throws it (castQ for `ticks`). */
  pose(ticks: number, lift: boolean): void;
  /** Drops the swing in progress. */
  cancelSwing(): void;
  /** Smashes the light hostile shots inside `box`; returns where they were. */
  cut(box: TileBox): { x: number; y: number }[];
  solid(tx: number, ty: number): boolean;
}

export interface TrumpRuntime {
  readonly state: TrumpRuntimeState;
  step(input: PlayerInput): void;
  hold(input: PlayerInput): void;
  /** True while the card is held up: Nil walks slowly and does not attack. */
  charging(): boolean;
  slot(): SpecialInfo;
  hashString(): string;
}

export const hasTrump = (def: Pick<WeaponDef, 'special'>): boolean => def.special === 'trump';

/** The stage `tick` ticks of holding reach (0–2). */
export function trumpStage(tick: number): number {
  let st = 0;
  for (let i = 0; i < TRUMP.stages.length; i++) if (tick >= TRUMP.stages[i]!.at) st = i;
  return st;
}

/** The distance from (x, y) to the nearest point of `b` (0 inside). */
const distTo = (b: TileBox, x: number, y: number): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));

export function createTrump(host: TrumpHost): TrumpRuntime {
  const { player: p, hits, run } = host;
  const enabled = hasTrump(host.def);
  const s: TrumpRuntimeState = { charge: null, card: null, burst: null, cd: 0, buffer: 0, throws: 0, strikes: 0, bursts: 0 };
  const found: Hittable[] = [];
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const ev = (e: SimEvent): void => host.event(e);
  const nilX = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  /** Where the card is held: over his head, a little ahead. */
  const held = (): { x: number; y: number } => ({ x: nilX() + p.facing * TRUMP.ahead, y: feet() - TRUMP.height });
  const around = (x: number, y: number, r: number): TileBox => {
    box.x0 = x - r;
    box.y0 = y - r;
    box.x1 = x + r;
    box.y1 = y + r;
    return box;
  };

  /** One blow on `h` through the pipeline (the trophies grow the damage). */
  const blow = (h: Hittable, damage: number, knockback: number, fromX: number): { killed: boolean; blocked: boolean; crit: boolean } => {
    const mods = damageMods({ run, levelTick: host.tick() });
    const roll = mods.critChance > 0 ? host.rng.next() : 1;
    const out = resolveDamage(specialDamage(run, damage), mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
    const info: HitInfo = { damage: out.damage, source: 'ability', fromX, crit: out.crit, stagger: false, breaksShield: false, knockback };
    const r = h.onHit(info);
    return { killed: r.killed, blocked: r.blocked ?? false, crit: out.crit };
  };

  /** The burst at (x, y): the stage's blast on everything in its radius the card did not cut, and the light shots in it. */
  const burst = (c: TrumpCard, x: number, y: number): void => {
    const st = TRUMP.stages[c.stage]!;
    const r = st.blast.radius * c.scale;
    hits.overlapping(around(x, y, r), found);
    let stop = 0;
    for (const h of [...found]) {
      if (c.hit.includes(h.uid) || distTo(h.box(), x, y) > r) continue;
      const hb = h.box();
      const hx = (hb.x0 + hb.x1) / 2;
      const hy = (hb.y0 + hb.y1) / 2;
      const res = blow(h, st.blast.damage, st.blast.knockback, x);
      if (res.blocked) continue;
      ev({ kind: 'cue', id: 'weapon.cards.trump.blasthit', x: hx, y: hy });
      if (res.killed) ev({ kind: 'cue', id: 'player.kill', x: hx, y: hy });
      ev({ kind: 'vfx', id: 'trump.blasthit', x: hx, y: hy, dir: hx >= x ? 1 : -1 });
      if (res.crit) ev({ kind: 'vfx', id: 'hit.crit', x: hx, y: hy });
      stop = Math.max(stop, res.killed ? COMBAT.killHitstop : 2 + c.stage);
    }
    for (const cut of host.cut(around(x, y, r))) ev({ kind: 'vfx', id: 'hit.spark.side', x: cut.x, y: cut.y, dir: c.dir });
    s.card = null;
    s.burst = { x, y, radius: r, stage: c.stage, tick: 0 };
    s.bursts++;
    ev({ kind: 'cue', id: `weapon.cards.trump.burst${c.stage + 1}`, x, y });
    // `dir` carries the burst's radius in tiles: the view draws its rings to it (and reads the stage off `state.burst`).
    ev({ kind: 'vfx', id: 'trump.burst', x, y, dir: r });
    ev({ kind: 'light', x, y, radius: r * 1.6, ticks: 18 + 8 * c.stage, color: '#ffe9a8' });
    ev({ kind: 'shake', trauma: st.trauma });
    if (stop > 0) ev({ kind: 'hitstop', ticks: stop });
  };

  /** The card meets `h` in flight. Returns true when it bursts there (a boss, or a blow a shield stopped). */
  const strike = (c: TrumpCard, h: Hittable): boolean => {
    c.hit.push(h.uid);
    const st = TRUMP.stages[c.stage]!;
    const hb = h.box();
    const hx = Math.max(hb.x0, Math.min(hb.x1, c.x));
    const hy = Math.max(hb.y0, Math.min(hb.y1, c.y));
    // The shove goes the way the card flies (from just behind it), or away from Nil on a throw straight up or down.
    const fromX = Math.abs(c.vx) > 2 ? c.x - Math.sign(c.vx) * 2 : nilX();
    const res = blow(h, st.damage, st.blast.knockback * 0.6, fromX);
    if (res.blocked) {
      ev({ kind: 'cue', id: 'weapon.cards.clang', x: hx, y: hy });
      ev({ kind: 'vfx', id: 'hit.clang', x: hx, y: hy, dir: c.dir });
      return true;
    }
    s.strikes++;
    ev({ kind: 'cue', id: 'weapon.cards.trump.hit', x: hx, y: hy });
    if (res.killed) ev({ kind: 'cue', id: 'player.kill', x: hx, y: hy });
    ev({ kind: 'vfx', id: 'trump.hit', x: hx, y: hy, dir: c.vx >= 0 ? 1 : -1 });
    if (res.crit) ev({ kind: 'vfx', id: 'hit.crit', x: hx, y: hy });
    ev({ kind: 'hitstop', ticks: res.killed ? COMBAT.killHitstop : 2 + c.stage * 2 });
    ev({ kind: 'shake', trauma: res.killed ? COMBAT.killTrauma : COMBAT.hitTrauma * (1 + c.stage * 0.5) });
    return h.boss === true;
  };

  const fly = (c: TrumpCard): void => {
    c.prevX = c.x;
    c.prevY = c.y;
    c.tick++;
    const st = TRUMP.stages[c.stage]!;
    const n = Math.max(1, Math.ceil((Math.hypot(c.vx, c.vy) * DT) / MAX_STEP));
    const r = st.radius * c.scale;
    for (let i = 0; i < n; i++) {
      const nx = c.x + (c.vx * DT) / n;
      const ny = c.y + (c.vy * DT) / n;
      if (host.solid(Math.floor(nx), Math.floor(ny))) return burst(c, c.x, c.y);
      c.x = nx;
      c.y = ny;
      hits.overlapping(around(c.x, c.y, r), found);
      for (const h of [...found]) {
        if (c.hit.includes(h.uid) || !(h.alive?.() ?? true)) continue;
        if (strike(c, h)) return burst(c, c.x, c.y);
      }
      for (const cut of host.cut(around(c.x, c.y, r))) ev({ kind: 'vfx', id: 'hit.spark.side', x: cut.x, y: cut.y, dir: c.dir });
    }
    c.trail.push(c.x, c.y);
    while (c.trail.length > TRAIL * 2) c.trail.splice(0, 2);
    if (c.tick >= st.life) burst(c, c.x, c.y);
  };

  /** Lets go: the card leaves his raised hand toward the cursor (no cursor: the way he faces). */
  const toss = (input: PlayerInput): void => {
    const ch = s.charge!;
    const st = TRUMP.stages[ch.stage]!;
    const hasAim = Number.isFinite(input.aimX) && Number.isFinite(input.aimY);
    if (hasAim) p.facing = input.aimX! >= nilX() ? 1 : -1;
    const o = held();
    let dx: number = p.facing;
    let dy = 0;
    if (hasAim && Math.hypot(input.aimX! - o.x, input.aimY! - o.y) > 0.4) {
      dx = input.aimX! - o.x;
      dy = input.aimY! - o.y;
    }
    const len = Math.hypot(dx, dy);
    const card: TrumpCard = {
      x: o.x, y: o.y, prevX: o.x, prevY: o.y, vx: (dx / len) * st.speed, vy: (dy / len) * st.speed, stage: ch.stage, dir: p.facing,
      tick: 0, scale: weaponScale(run), trail: [o.x, o.y], hit: [],
    };
    s.card = card;
    s.charge = null;
    s.cd = specialCooldown(run, TRUMP.cooldown);
    s.throws++;
    host.pose(TRUMP.throwPose, false);
    ev({ kind: 'cue', id: `weapon.cards.trump.throw${ch.stage + 1}`, x: o.x, y: o.y });
    // `dir` carries the stage (0–2): the view sizes the flash to it.
    ev({ kind: 'vfx', id: 'trump.throw', x: o.x, y: o.y, dir: ch.stage });
    ev({ kind: 'shake', trauma: st.trauma * 0.6 });
    // Point-blank against stone (a low ceiling): it bursts in his hand.
    if (host.solid(Math.floor(o.x), Math.floor(o.y))) burst(card, o.x, o.y);
  };

  const start = (): void => {
    host.cancelSwing();
    s.charge = { tick: 0, stage: 0 };
    host.pose(TRUMP.maxHold + 2, true);
    const o = held();
    ev({ kind: 'cue', id: 'weapon.cards.trump.charge', x: o.x, y: o.y });
    ev({ kind: 'vfx', id: 'trump.charge', x: o.x, y: o.y, dir: p.facing });
  };

  return {
    state: s,
    step(input) {
      if (!enabled) return;
      if (input.special) s.buffer = COMBAT.bufferTicks;
      else if (s.buffer > 0) s.buffer--;
      if (s.burst && ++s.burst.tick > TRUMP.burstLife) s.burst = null;
      if (s.card) fly(s.card);
      if (s.charge) {
        s.buffer = 0;
        // A hit that knocks him back drops the card (the cooldown is not spent).
        if (p.knock > 0) {
          const o = held();
          s.charge = null;
          ev({ kind: 'cue', id: 'weapon.cards.trump.drop', x: o.x, y: o.y });
          ev({ kind: 'vfx', id: 'trump.drop', x: o.x, y: o.y, dir: p.facing });
          return;
        }
        const ch = s.charge;
        ch.tick++;
        const stage = trumpStage(ch.tick);
        if (stage > ch.stage) {
          ch.stage = stage;
          const o = held();
          ev({ kind: 'cue', id: `weapon.cards.trump.stage${stage + 1}`, x: o.x, y: o.y });
          // `dir` carries the stage reached (1 or 2).
          ev({ kind: 'vfx', id: 'trump.stage', x: o.x, y: o.y, dir: stage });
          ev({ kind: 'light', x: o.x, y: o.y, radius: 3 + 2.5 * stage, ticks: 16, color: '#ffe9a8' });
          ev({ kind: 'shake', trauma: 0.12 + 0.14 * stage });
          ev({ kind: 'hitstop', ticks: 2 + stage * 2 });
        }
        if (!(input.specialHeld ?? false) || ch.tick >= TRUMP.maxHold) toss(input);
        return;
      }
      if (s.cd > 0) {
        if (input.special && s.cd > COMBAT.bufferTicks) {
          s.buffer = 0;
          ev({ kind: 'cue', id: 'weapon.cards.trump.denied' });
          ev({ kind: 'vfx', id: 'trump.denied', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        if (--s.cd === 0 && s.buffer === 0) {
          ev({ kind: 'cue', id: 'weapon.cards.trump.ready' });
          ev({ kind: 'vfx', id: 'trump.ready', x: nilX(), y: feet() - 1, dir: p.facing });
        }
        return;
      }
      if (s.buffer > 0 && host.canAct()) {
        s.buffer = 0;
        start();
      }
    },
    hold(input) {
      if (enabled && input.special) s.buffer = COMBAT.bufferTicks;
    },
    charging: () => s.charge !== null,
    slot() {
      if (!enabled) return { state: 'unclaimed', cooldown: 0, secs: 0 };
      const full = specialCooldown(run, TRUMP.cooldown);
      if (s.charge) return { state: 'cooling', cooldown: 1, secs: Math.ceil(full / TICK_HZ) };
      if (s.cd > 0) return { state: 'cooling', cooldown: s.cd / full, secs: Math.ceil(s.cd / TICK_HZ) };
      return { state: 'ready', cooldown: 0, secs: 0 };
    },
    hashString() {
      const c = s.card;
      const ch = s.charge;
      return `${s.cd},${s.throws},${s.strikes},${s.bursts}|${ch ? `${ch.tick},${ch.stage}` : '-'}|${c ? `${c.x.toFixed(3)},${c.y.toFixed(3)},${c.hit.length}` : '-'}`;
    },
  };
}
