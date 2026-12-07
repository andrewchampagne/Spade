/**
 * The boons inside a level (DESIGN_BIBLE §8.2, P2-T10): the Q/E/R actives (Valkyrie's falling sword, Zeus's homing
 * bolt, Fūjin's wind thrust, Ra's sun blast), their cooldowns, Achilles, and Excommunicate (the Void Bishop seals a boon for a while).
 * Passives live elsewhere: movement in `moveModsFor` (sim.ts, re-applied here when a seal changes), damage in
 * `damageMods` (damage.ts). Every ability hit goes through the §7.1 pipeline (its own base, the bonus bucket, crits).
 *
 * Q and E hold whichever Q/E actives the run has claimed (`run.slots`, the user 2026-12-05); R is always Ra. Cooldowns
 * belong to the key. Cooldowns start full each level (every level opens with Q and E ready); Ra's one use is `RunState.raUsed`.
 * Targets: Zeus and Ra aim at live enemies and hittable bosses (not hazard actors) and training dummies (`boonTargets`);
 * Valkyrie's sword strikes everything hittable in its area, seals and urns included, like a weapon. Pure.
 */
import type { BoonId, CardInfo, HitInfo, Rng, RunState, SimEvent } from '../../schema/index.ts';
import { BOON, boon, type SlotKey } from '../boons.ts';
import { SUB } from '../platformer/collide.ts';
import type { MoveMods, PlayerInput, PlayerState } from '../platformer/controller.ts';
import { COMBAT } from '../tuning.ts';
import type { ActorRecord } from './actors.ts';
import { damageMods, resolveDamage } from './damage.ts';
import type { DummyState } from './dummy.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';

export type AbilityKey = SlotKey | 'r';
/** The boon behind a key: Q/E from the run's slots, R is Ra (owned or not). */
export function slotBoon(run: Pick<RunState, 'slots'>, key: AbilityKey): BoonId | null {
  return key === 'r' ? 'ra' : run.slots[key];
}
const KEYS: readonly AbilityKey[] = ['q', 'e', 'r'];
/** Light pools the abilities cast (presentation only, `light` events). */
const LIGHT = { gilt: '#f0d38a', bolt: '#a8fff0' } as const;

/** Valkyrie's sword: its impact area is fixed at the cast (full-grid tiles). */
export interface SwordState {
  /** Area bottom-centre. */
  readonly x: number;
  readonly y: number;
  readonly box: TileBox;
  /** Ticks since the cast. */
  tick: number;
  /** Strikes landed so far (0–5). */
  strikes: number;
}

/** Fūjin's thrust in progress: ticks since the cast, its direction, the targets already pierced. */
export interface ThrustState {
  tick: number;
  readonly dir: 1 | -1;
  readonly hit: number[];
}

/** Zeus's bolt (full-grid tiles, tiles/s). */
export interface BoltState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The locked target's uid, 0 for none (it flies `blind` tiles toward the cursor and fizzles). */
  target: number;
  /** Ticks since launch. */
  tick: number;
  /** Hits landed (0–2); `next` counts down to the next hit once it has reached the target. */
  hits: number;
  next: number;
  /** Tiles flown (the blind bolt's limit). */
  flown: number;
  /** Recent positions, newest last (x, y pairs): the view draws the crackling trail. */
  readonly trail: number[];
}

export interface BoonsState {
  /** Ticks until each active is ready (0 = ready). Ra's is unused: `run.raUsed` spends it. */
  readonly cd: Record<AbilityKey, number>;
  /** Excommunicated boons: ticks left and the seal's full length (the HUD sweep). */
  readonly sealed: Partial<Record<BoonId, { left: number; total: number }>>;
  readonly swords: SwordState[];
  readonly bolts: BoltState[];
  /** Fūjin's lunge, or null. */
  thrust: ThrustState | null;
  /** Ra's windup in progress (ticks since the press), or null. */
  ra: { tick: number } | null;
  /** Zeus's cast: ticks until the bolt leaves Nil's hand (−1 = none). */
  zeusCast: number;
  /** Achilles: used this level; its invulnerable ticks left (the view's gold shimmer). */
  achillesUsed: boolean;
  achilles: number;
  /** Buffered presses (forgiving inputs, §1.2): ticks each stays live. */
  readonly buffer: Record<AbilityKey, number>;
  /** Casts this level (tests, debug). */
  readonly casts: Record<AbilityKey, number>;
}

export interface BoonHost {
  readonly run: RunState;
  readonly player: PlayerState;
  /** The controller's live mods (seals re-apply them). */
  readonly mods: MoveMods;
  readonly hits: HitRegistry;
  /** The level card (Ra's percent: courts 35%, the Void and the God 20%). */
  readonly card: CardInfo;
  /** The level's combat stream (crit rolls, Excommunicate's pick). */
  readonly rng: Rng;
  tick(): number;
  event(e: SimEvent): void;
  /** True while Nil may cast (in play, not knocked back). */
  canAct(): boolean;
  pose(clip: 'castQ' | 'castE' | 'castR'): void;
  /** Nil invulnerable for at least `ticks` (Achilles). */
  invuln(ticks: number): void;
  /** Live targets for Zeus and Ra (`boonTargets`). */
  targets(): readonly Hittable[];
  /** A solid cell (Valkyrie finds the floor). */
  solid(tx: number, ty: number): boolean;
  /** Movement mods for the run's boons (sim.ts `moveModsFor`), before seals. */
  baseMods(): MoveMods;
  /** Fūjin: Nil lunges `distance` tiles toward `dir` over `ticks` (through the dash state: gravity off). */
  lunge(dir: 1 | -1, ticks: number, distance: number): void;
}

/** What one Q/E/R slot shows (the HUD's `AbilitySlot`, §17.2). */
export interface SlotInfo {
  /** The boon in the slot (null: none claimed). */
  readonly boon: BoonId | null;
  readonly state: 'unclaimed' | 'ready' | 'cooling' | 'sealed' | 'spent';
  /** Fraction still to go (1 = just cast or sealed, 0 = ready). */
  readonly cooldown: number;
  /** Whole seconds left. */
  readonly secs: number;
}

export interface BoonRuntime {
  readonly state: BoonsState;
  /** One tick (after Nil's): presses, casts, the sword, bolts, Ra, Achilles, seals. */
  step(input: PlayerInput): void;
  /** During hit-stop: remembers ability presses so they land on the first tick after it. */
  hold(input: PlayerInput): void;
  /**
   * Seals boon `id` for `ticks` (it cannot be used; the HUD slot shows "sealed"). Sealable: the Q/E/R actives and the
   * movement passives (Hermes, Iris, Fenrir's swing speed); a longer seal on a sealed boon extends it.
   */
  seal(id: BoonId, ticks: number): void;
  /**
   * Excommunicate (§8.2 edge rules, the Void Bishop calls it): seals a Q/E active if one is slotted (both: one at
   * random, `combat` stream) for `ticks` (default 8 s). Returns the boon sealed, or null.
   */
  excommunicate(ticks?: number): BoonId | null;
  isSealed(id: BoonId): boolean;
  /** Re-applies the movement mods (after a seal ends or a boon is granted mid-level). */
  refresh(): void;
  /** The HUD slot for `key`. */
  slot(key: AbilityKey): SlotInfo;
  /** For the sim's determinism hash. */
  hashString(): string;
}

/** Zeus and Ra's targets: live enemies and bosses (not hazard actors, not dying) and training dummies. */
export function boonTargets(actors: readonly ActorRecord[], dummies: readonly DummyState[], hits: HitRegistry, out: Hittable[] = []): Hittable[] {
  out.length = 0;
  for (const a of actors) {
    // A boss in its intro, roar or defeat cannot be hurt: not a target (Ra is not wasted on it).
    if (a.dead || a.dying > 0 || a.role === 'hazard' || a.stage === 'intro' || a.stage === 'roar' || a.stage === 'defeat') continue;
    const h = hits.get(a.uid);
    if (h && (h.alive?.() ?? true)) out.push(h);
  }
  for (const d of dummies) {
    const h = hits.get(d.uid);
    if (h) out.push(h);
  }
  return out;
}

const centre = (b: TileBox): { x: number; y: number } => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });

/** The slot for a run with no level (the table): owned actives are ready, a spent Ra is spent. */
export function idleSlot(run: RunState, key: AbilityKey): SlotInfo {
  const boon = slotBoon(run, key);
  if (!boon || !run.boons.includes(boon)) return { boon: null, state: 'unclaimed', cooldown: 0, secs: 0 };
  if (key === 'r' && run.raUsed) return { boon, state: 'spent', cooldown: 1, secs: 0 };
  return { boon, state: 'ready', cooldown: 0, secs: 0 };
}

export function createBoons(host: BoonHost): BoonRuntime {
  const { run, player: p, hits } = host;
  const V = BOON.valkyrie;
  const Z = BOON.zeus;
  const F = BOON.fujin;
  const s: BoonsState = {
    cd: { q: 0, e: 0, r: 0 }, sealed: {}, swords: [], bolts: [], thrust: null, ra: null, zeusCast: -1, achillesUsed: false, achilles: 0,
    buffer: { q: 0, e: 0, r: 0 }, casts: { q: 0, e: 0, r: 0 },
  };
  let lastHearts = run.hearts;
  let aim: { x: number; y: number } | null = null;
  const found: Hittable[] = [];

  const owned = (id: BoonId): boolean => run.boons.includes(id);
  const isSealed = (id: BoonId): boolean => (s.sealed[id]?.left ?? 0) > 0;
  const usable = (id: BoonId): boolean => owned(id) && !isSealed(id);
  const nilX = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  const chest = (): { x: number; y: number } => ({ x: nilX(), y: feet() - 1.1 });
  const ev = (e: SimEvent): void => host.event(e);

  const refresh = (): void => {
    const base = host.baseMods();
    const m = host.mods;
    m.moveSpeed = isSealed('hermes') ? 1 : base.moveSpeed;
    m.accel = isSealed('hermes') ? 1 : base.accel;
    m.airJumps = isSealed('iris') ? 0 : base.airJumps;
    m.dash = base.dash;
    m.attackSpeed = isSealed('fenrir') ? 1 : base.attackSpeed;
  };

  /** One ability hit through the §7.1 pipeline; returns what the target reported. */
  const strike = (h: Hittable, base: number, fromX: number, knockback?: number): { killed: boolean; taken: number; crit: boolean } => {
    const mods = damageMods({ run, levelTick: host.tick() });
    const roll = mods.critChance > 0 ? host.rng.next() : 1;
    const out = resolveDamage(base, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
    const info: HitInfo = { damage: out.damage, source: 'ability', fromX, crit: out.crit, stagger: true, breaksShield: false, ...(knockback ? { knockback } : {}) };
    const r = h.onHit(info);
    const c = centre(h.box());
    if (!r.blocked) {
      if (r.killed) ev({ kind: 'cue', id: 'player.kill', x: c.x, y: c.y });
      if (out.crit) ev({ kind: 'vfx', id: 'hit.crit', x: c.x, y: c.y });
    }
    return { killed: r.killed, taken: r.taken, crit: out.crit };
  };

  // ---- Q · Valkyrie: the area sits on the floor 3 tiles ahead (an airborne cast finds the floor up to 8 below).
  const castValkyrie = (): void => {
    const x = nilX() + V.ahead * p.facing;
    const col = Math.floor(x);
    let y = Math.ceil(feet() - 1e-6);
    for (let i = 0; i < 3 && host.solid(col, y - 1); i++) y--; // inside a wall: climb to air
    for (let i = 0; i < V.drop && !host.solid(col, y); i++) y++;
    s.swords.push({ x, y, box: { x0: x - V.w / 2, y0: y - V.h, x1: x + V.w / 2, y1: y }, tick: -1, strikes: 0 }); // 0 after this tick
    host.pose('castQ');
    ev({ kind: 'cue', id: 'ability.valkyrie', x, y });
    ev({ kind: 'vfx', id: 'boon.valkyrie.cast', x: nilX(), y: feet(), dir: p.facing });
  };

  const stepSword = (w: SwordState): boolean => {
    w.tick++;
    if (w.strikes < V.strikes && w.tick === V.first + V.gap * w.strikes) {
      const first = w.strikes === 0;
      w.strikes++;
      hits.overlapping(w.box, found);
      let killed = false;
      for (const h of [...found]) {
        const r = strike(h, V.damage, w.x, first ? 9 : 4);
        killed ||= r.killed;
        if (r.taken > 0) {
          const c = centre(h.box());
          ev({ kind: 'vfx', id: 'hit.spark.down', x: c.x, y: c.y });
        }
      }
      ev({ kind: 'vfx', id: first ? 'boon.valkyrie.impact' : 'boon.valkyrie.strike', x: w.x, y: w.y });
      if (first) ev({ kind: 'light', x: w.x, y: w.y - 1.5, radius: 5, ticks: V.gap * (V.strikes - 1) + 48, color: LIGHT.gilt });
      ev({ kind: 'shake', trauma: first ? 0.55 : killed ? COMBAT.killTrauma : 0.2 });
      if (first || killed) ev({ kind: 'hitstop', ticks: first ? 6 : 8 });
    }
    return w.tick < V.first + V.gap * (V.strikes - 1) + 36; // the sword lingers 0.3 s, then fades
  };

  // ---- E · Zeus: the enemy nearest the cursor within 20 tiles of Nil; none → 12 tiles toward the cursor.
  const zeusTarget = (): Hittable | null => {
    const n = chest();
    const a = aim ?? { x: n.x + p.facing * Z.blind, y: n.y };
    let best: Hittable | null = null;
    let bd = Infinity;
    for (const h of host.targets()) {
      const c = centre(h.box());
      if ((c.x - n.x) ** 2 + (c.y - n.y) ** 2 > Z.range * Z.range) continue;
      const d = (c.x - a.x) ** 2 + (c.y - a.y) ** 2;
      if (d < bd) {
        bd = d;
        best = h;
      }
    }
    return best;
  };

  const launchBolt = (): void => {
    const n = chest();
    const t = zeusTarget();
    const a = aim ?? { x: n.x + p.facing * Z.blind, y: n.y };
    let dx = a.x - n.x;
    let dy = a.y - n.y;
    if (t) {
      // A homing kick: leave upward and curve in (it reads as lightning, not a bullet).
      const c = centre(t.box());
      dx = c.x - n.x;
      dy = c.y - n.y - Math.max(4, Math.abs(c.x - n.x) * 0.6);
    }
    const len = Math.hypot(dx, dy) || 1;
    s.bolts.push({ x: n.x, y: n.y, vx: (dx / len) * Z.speed, vy: (dy / len) * Z.speed, target: t?.uid ?? 0, tick: 0, hits: 0, next: -1, flown: 0, trail: [n.x, n.y] });
    ev({ kind: 'vfx', id: 'boon.zeus.launch', x: n.x, y: n.y, dir: p.facing });
  };

  const boltHit = (b: BoltState, h: Hittable): void => {
    const c = centre(h.box());
    b.x = c.x;
    b.y = c.y;
    const r = strike(h, Z.damage, nilX());
    b.hits++;
    ev({ kind: 'vfx', id: 'boon.zeus.hit', x: c.x, y: c.y, dir: b.hits });
    ev({ kind: 'light', x: c.x, y: c.y, radius: 3, ticks: 30, color: LIGHT.bolt });
    ev({ kind: 'shake', trauma: r.killed ? COMBAT.killTrauma : 0.3 });
    ev({ kind: 'hitstop', ticks: r.killed ? COMBAT.killHitstop : 4 });
    b.next = b.hits < Z.hits && !r.killed ? Z.gap : -1;
  };

  /** Steps one bolt; false when it is done. */
  const stepBolt = (b: BoltState): boolean => {
    b.tick++;
    const live = b.target ? hits.get(b.target) : undefined;
    const target = live && (live.alive?.() ?? true) ? live : null;
    if (b.hits > 0) {
      // Reached: it holds on the target and strikes again 0.1 s later (gone if the target died).
      if (!target || b.next < 0) return false;
      const c = centre(target.box());
      b.x = c.x;
      b.y = c.y;
      if (--b.next === 0) boltHit(b, target);
      return b.next > 0;
    }
    if (b.target && !target) {
      // The target died in flight: lock the next nearest, else fly on blind.
      const next = host.targets().reduce<Hittable | null>((best, h) => {
        const c = centre(h.box());
        const d = (c.x - b.x) ** 2 + (c.y - b.y) ** 2;
        if (d > Z.range * Z.range) return best;
        if (!best) return h;
        const bc = centre(best.box());
        return d < (bc.x - b.x) ** 2 + (bc.y - b.y) ** 2 ? h : best;
      }, null);
      b.target = next?.uid ?? 0;
      return true;
    }
    const dt = 1 / 120;
    if (target) {
      const c = centre(target.box());
      const want = Math.atan2(c.y - b.y, c.x - b.x);
      const cur = Math.atan2(b.vy, b.vx);
      let d = want - cur;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      // 720°/s, tightening over time so it never orbits a close target.
      const turn = Z.turn * dt * (1 + b.tick / 30);
      const a = cur + Math.max(-turn, Math.min(turn, d));
      b.vx = Math.cos(a) * Z.speed;
      b.vy = Math.sin(a) * Z.speed;
      const tb = target.box();
      const r = Z.reach;
      const reached = b.x > tb.x0 - r && b.x < tb.x1 + r && b.y > tb.y0 - r && b.y < tb.y1 + r;
      if (reached || b.tick >= Z.life) {
        boltHit(b, target);
        return b.next > 0;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.flown += Z.speed * dt;
    b.trail.push(b.x, b.y);
    if (b.trail.length > 16) b.trail.splice(0, 2);
    if (!target && b.flown >= Z.blind) {
      ev({ kind: 'vfx', id: 'boon.zeus.fizzle', x: b.x, y: b.y });
      return false;
    }
    return true;
  };

  // ---- Q/E · Fūjin: a lunge toward the held direction (else facing), untouchable; the spear pierces each target once.
  const castThrust = (input: PlayerInput): void => {
    const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dir: 1 | -1 = mx !== 0 ? (mx > 0 ? 1 : -1) : p.facing;
    host.lunge(dir, F.ticks, F.distance);
    host.invuln(F.ticks + F.grace);
    s.thrust = { tick: -1, dir, hit: [] };
    ev({ kind: 'cue', id: 'ability.fujin', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.fujin.thrust', x: nilX(), y: feet() - 1, dir });
  };

  /** Steps the thrust after Nil moved this tick; false when it is done. */
  const stepThrust = (t: ThrustState): boolean => {
    t.tick++;
    const x = nilX();
    const top = feet() - F.top;
    const bottom = feet() - F.bottom;
    const box: TileBox = t.dir > 0 ? { x0: x - F.back, y0: top, x1: x + F.reach, y1: bottom } : { x0: x - F.reach, y0: top, x1: x + F.back, y1: bottom };
    hits.overlapping(box, found);
    let landed = false;
    let killed = false;
    for (const h of [...found]) {
      if (t.hit.includes(h.uid)) continue;
      t.hit.push(h.uid);
      const r = strike(h, F.damage, x - t.dir, F.knockback);
      if (r.taken > 0 || r.killed) {
        landed = true;
        killed ||= r.killed;
        const c = centre(h.box());
        ev({ kind: 'vfx', id: 'hit.spark', x: c.x, y: c.y, dir: t.dir });
      }
    }
    if (landed) {
      ev({ kind: 'shake', trauma: killed ? COMBAT.killTrauma : 0.3 });
      ev({ kind: 'hitstop', ticks: killed ? COMBAT.killHitstop : F.hitstop });
    }
    if (t.tick % 3 === 0 && t.tick < F.ticks) ev({ kind: 'vfx', id: 'boon.fujin.trail', x, y: feet() - 1, dir: t.dir });
    return t.tick < F.ticks + 2;
  };

  // ---- R · Ra: with nothing alive it is not spent; else a 0.6 s windup, then the blast.
  const castRa = (): void => {
    if (host.targets().length === 0) {
      ev({ kind: 'vfx', id: 'boon.ra.none', x: nilX(), y: feet() });
      return;
    }
    run.raUsed = true;
    s.ra = { tick: -1 };
    host.pose('castR');
    ev({ kind: 'cue', id: 'ability.ra', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.ra.windup', x: nilX(), y: feet() });
    ev({ kind: 'playerLight', radius: 7, ticks: BOON.ra.windup + 60 });
  };

  const raBlast = (): void => {
    const pct = host.card.kind === 'void' || host.card.kind === 'god' ? BOON.ra.void : BOON.ra.court;
    const x = nilX();
    ev({ kind: 'vfx', id: 'boon.ra.blast', x, y: feet() - 1 });
    ev({ kind: 'light', x, y: feet() - 2, radius: 16, ticks: 120, color: LIGHT.gilt });
    for (const h of [...host.targets()]) {
      const c = centre(h.box());
      const boss = h.boss ?? false;
      // Non-bosses die outright (§8.2); bosses lose a share of their tier-scaled max HP (§7.1 step 4).
      const damage = boss ? resolveDamage(0, { bonus: 0, critChance: 0 }, 1, { boss, maxHp: h.maxHp?.() }, pct).damage : Math.max(1, Math.ceil(h.hp?.() ?? 999));
      const r = h.onHit({ damage, source: 'ability', fromX: x, crit: false, stagger: true, breaksShield: true });
      ev({ kind: 'vfx', id: 'boon.ra.burn', x: c.x, y: c.y });
      if (r.killed) ev({ kind: 'cue', id: 'player.kill', x: c.x, y: c.y });
    }
    ev({ kind: 'shake', trauma: 0.9 });
    ev({ kind: 'hitstop', ticks: 16 });
  };

  const tryCast = (key: AbilityKey, input: PlayerInput): boolean => {
    const id = slotBoon(run, key);
    if (!id || !usable(id) || !host.canAct()) return false;
    if (key === 'r') {
      if (run.raUsed || s.ra) return false;
      castRa();
      if (run.raUsed) s.casts.r++;
      return true; // a press with nothing alive is used up (not buffered), but Ra is not spent
    }
    if (s.cd[key] > 0) return false;
    s.cd[key] = boon(id).cooldown ?? 0;
    s.casts[key]++;
    if (id === 'valkyrie') castValkyrie();
    else if (id === 'fujin') castThrust(input);
    else {
      host.pose(key === 'q' ? 'castQ' : 'castE');
      s.zeusCast = Z.cast;
      ev({ kind: 'cue', id: 'ability.zeus', x: nilX(), y: feet() });
    }
    return true;
  };

  const seal = (id: BoonId, ticks: number): void => {
    const cur = s.sealed[id];
    const left = Math.max(cur?.left ?? 0, Math.round(ticks));
    s.sealed[id] = { left, total: Math.max(cur && cur.left > 0 ? cur.total : 0, left) };
    refresh();
    ev({ kind: 'vfx', id: 'boon.sealed', x: nilX(), y: feet() });
    ev({ kind: 'cue', id: 'boon.sealed', x: nilX(), y: feet() });
  };

  return {
    state: s,
    step(input) {
      if (input.aimX !== undefined && input.aimY !== undefined) aim = { x: input.aimX, y: input.aimY };
      // Seals and cooldowns.
      let unsealed = false;
      for (const id of Object.keys(s.sealed) as BoonId[]) {
        const e = s.sealed[id]!;
        if (e.left > 0 && --e.left === 0) unsealed = true;
      }
      if (unsealed) refresh();
      for (const k of KEYS) if (s.cd[k] > 0) s.cd[k]--;
      // Presses (buffered while Nil cannot act).
      const pressed: Record<AbilityKey, boolean> = { q: !!input.abilityQ, e: !!input.abilityE, r: !!input.abilityR };
      for (const k of KEYS) {
        if (pressed[k]) s.buffer[k] = COMBAT.bufferTicks;
        if (s.buffer[k] > 0 && tryCast(k, input)) s.buffer[k] = 0;
        else if (s.buffer[k] > 0) s.buffer[k]--;
      }
      // Effects in flight.
      if (s.zeusCast >= 0 && --s.zeusCast < 0) launchBolt();
      if (s.thrust && !stepThrust(s.thrust)) s.thrust = null;
      for (let i = s.swords.length - 1; i >= 0; i--) if (!stepSword(s.swords[i]!)) s.swords.splice(i, 1);
      for (let i = s.bolts.length - 1; i >= 0; i--) if (!stepBolt(s.bolts[i]!)) s.bolts.splice(i, 1);
      if (s.ra && ++s.ra.tick >= BOON.ra.windup) {
        s.ra = null;
        raBlast();
      }
      // Achilles: a drop below 20% of max (and still standing) → 3 s invulnerable, once per level.
      if (s.achilles > 0) s.achilles--;
      if (run.hearts < lastHearts && run.hearts > 0 && !s.achillesUsed && owned('achilles') && run.hearts < BOON.achillesFrac * run.maxHearts) {
        s.achillesUsed = true;
        s.achilles = BOON.achillesTicks;
        host.invuln(BOON.achillesTicks);
        ev({ kind: 'cue', id: 'boon.achilles', x: nilX(), y: feet() });
        ev({ kind: 'vfx', id: 'boon.achilles', x: nilX(), y: feet() });
      }
      lastHearts = run.hearts;
    },
    hold(input) {
      if (input.abilityQ) s.buffer.q = COMBAT.bufferTicks;
      if (input.abilityE) s.buffer.e = COMBAT.bufferTicks;
      if (input.abilityR) s.buffer.r = COMBAT.bufferTicks;
    },
    seal,
    excommunicate(ticks = BOON.excommunicateTicks) {
      const actives = [run.slots.q, run.slots.e].filter((b): b is BoonId => !!b && owned(b));
      const id: BoonId | null = actives.length > 1 ? host.rng.pick(actives) : actives[0] ?? null;
      if (id) seal(id, ticks);
      return id;
    },
    isSealed,
    refresh,
    slot(key) {
      const id = slotBoon(run, key);
      if (!id || !owned(id)) return { boon: null, state: 'unclaimed', cooldown: 0, secs: 0 };
      const sl = s.sealed[id];
      if (sl && sl.left > 0) return { boon: id, state: 'sealed', cooldown: sl.left / sl.total, secs: Math.ceil(sl.left / 120) };
      if (key === 'r') return run.raUsed ? { boon: id, state: 'spent', cooldown: 1, secs: 0 } : { boon: id, state: 'ready', cooldown: 0, secs: 0 };
      const total = boon(id).cooldown ?? 1;
      const left = Math.min(s.cd[key], total);
      return left > 0 ? { boon: id, state: 'cooling', cooldown: left / total, secs: Math.ceil(left / 120) } : { boon: id, state: 'ready', cooldown: 0, secs: 0 };
    },
    hashString() {
      const sealed = Object.entries(s.sealed).map(([k, v]) => `${k}${v!.left}`).join(',');
      const bolts = s.bolts.map((b) => `${b.x.toFixed(3)},${b.y.toFixed(3)},${b.hits}`).join(';');
      return `${s.cd.q},${s.cd.e}|${s.thrust ? `${s.thrust.tick}:${s.thrust.hit.length}` : '-'}|${sealed}|${s.swords.map((w) => w.strikes).join(',')}|${bolts}|${s.ra?.tick ?? -1}|${s.achilles}|${run.raUsed}`;
    },
  };
}
