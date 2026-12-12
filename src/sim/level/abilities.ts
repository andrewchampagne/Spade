/**
 * The boons inside a level (DESIGN_BIBLE §8.2, P2-T10): the Q/E/R actives (Valkyrie's falling sword, Zeus's homing
 * bolt, Fūjin's wind thrust, Ra's sun blast, Chaos's void geyser, Chronos's stopped time; 2026-12-11: Atlas's falling
 * void sphere, Athena's empowered attack, Artemis's seeking arrows), their cooldowns, Achilles, Iris's wind aura on
 * the double jump (`airJump`), Poseidon's bubble (`absorb`, asked by `Nil.hurt`), and Excommunicate (the Void Bishop
 * seals a boon for a while).
 * Passives live elsewhere: movement in `moveModsFor` (sim.ts, re-applied here when a seal changes), damage in
 * `damageMods` (damage.ts). Every ability hit goes through the §7.1 pipeline (its own base, the bonus bucket, crits).
 *
 * Q and E hold whichever Q/E actives the run has claimed (`run.slots`, the user 2026-12-05); R is always Ra. Cooldowns
 * belong to the key. Cooldowns start full each level (every level opens with Q and E ready); Ra's one use is `RunState.raUsed`.
 * Targets: Zeus and Ra aim at live enemies and hittable bosses (not hazard actors) and training dummies (`boonTargets`);
 * Valkyrie's sword strikes everything hittable in its area, seals and urns included, like a weapon. Pure.
 */
import type { BoonId, CardInfo, HitInfo, Rng, RunState, SimEvent } from '../../schema/index.ts';
import { BOON, boon, boonValue, raShare, type SlotKey } from '../boons.ts';
import { SUB } from '../platformer/collide.ts';
import type { MoveMods, PlayerInput, PlayerState } from '../platformer/controller.ts';
import { trophySpeed } from '../trophies.ts';
import { COMBAT, secs, TICK_HZ } from '../tuning.ts';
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
const LIGHT = { gilt: '#f0d38a', bolt: '#a8fff0', water: '#8fe6ff', void: '#b04cff', clock: '#dfe6f8', moon: '#cfe8ff' } as const;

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

/** Poseidon's bubble: up or re-forming, and when it last popped (the view's burst). */
export interface ShieldState {
  /** True while the bubble is up (owned, and not re-forming). */
  up: boolean;
  /** Ticks until it re-forms (0 = up). */
  cd: number;
  /** Ticks since it last popped (capped; the view's shatter). */
  popped: number;
  /** Hits it has taken this level (tests, debug). */
  pops: number;
}

/** Chaos's geyser: the channel (Nil rooted), then the eruption rising through the map. */
export interface ChaosState {
  phase: 'channel' | 'erupt';
  /** Ticks in this phase. */
  tick: number;
  /** The column's centre (full-grid tiles): the cursor's x when it was cast. */
  x: number;
  /** The targets already hit (each is hit once). */
  readonly hit: number[];
}

/** Chronos's stopped time: ticks left and its full length (the HUD, the view's ring). */
export interface ChronosState {
  left: number;
  readonly total: number;
}

/** One burst of Iris's wind aura (the view draws its swirl while it lives). Full-grid tiles. */
export interface GustState {
  readonly x: number;
  readonly y: number;
  /** Ticks since it burst. */
  tick: number;
  /** Its radius (tiles). */
  readonly r: number;
}

/** Atlas's sphere: the cast, the fall, then the burst's crater. Full-grid tiles, tiles/s. */
export interface AtlasState {
  phase: 'cast' | 'fall' | 'burst';
  /** Ticks in this phase. */
  tick: number;
  /** The sphere's centre now, and at the start of this tick (render interpolation). */
  readonly x: number;
  y: number;
  prevY: number;
  vy: number;
  /** The floor it falls to: the top of the first solid row under the target. */
  readonly floor: number;
  /** The sphere's radius and the burst's (tiles). */
  readonly r: number;
  readonly blast: number;
  /** Uids the burst struck; how many took damage (tests, debug). */
  readonly hit: number[];
  landed: number;
}

/** One of Artemis's arrows (full-grid tiles, tiles/s). */
export interface ArrowState {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  /** The target's uid, 0 for none (it drifts and fades). */
  target: number;
  /** Ticks since it left the bow. */
  tick: number;
  /** Ticks it has had nothing to seek (it fades on `life`). */
  idle: number;
  /** Recent positions, newest last (x, y pairs): the view draws the moonlit trail. */
  readonly trail: number[];
  /** The arrow's place in its volley (the view staggers its glint). */
  readonly i: number;
}

/** A volley still leaving the bow: arrows left, ticks to the next, the heading and the targets they share. */
interface VolleyState {
  left: number;
  next: number;
  readonly n: number;
  readonly base: number;
  readonly targets: number[];
}

export interface BoonsState {
  /** Ticks until each active is ready (0 = ready). Ra's is unused: `run.raUsed` spends it. */
  readonly cd: Record<AbilityKey, number>;
  /** Poseidon's shield. */
  readonly shield: ShieldState;
  /** Chaos's channel or eruption, or null; and whether this level's one use is spent. */
  chaos: ChaosState | null;
  chaosUsed: boolean;
  /** Chronos's stopped time, or null (the sim freezes the level; the view goes grey). */
  chronos: ChronosState | null;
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
  /** Iris's wind aura bursts on screen (newest last). */
  readonly gusts: GustState[];
  /** Atlas's sphere, or null; and whether this level's one use is spent. */
  atlas: AtlasState | null;
  atlasUsed: boolean;
  /** Artemis's arrows in flight, and the volley still leaving the bow. */
  readonly arrows: ArrowState[];
  volley: VolleyState | null;
  /** Artemis's draw: ticks until the first arrow leaves (−1 = none). */
  artemisCast: number;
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
  /** Nil's cast clip over his movement; `ticks` stretches or cuts it (Chaos holds one across its whole channel). */
  pose(clip: 'castQ' | 'castE' | 'castR', ticks?: number): void;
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
  /** The level's height in full-grid tiles (Chaos's geyser runs the whole of it). */
  mapH(): number;
  /** Chronos: destroys every hostile shot; returns where each hung. */
  clearShots(): { x: number; y: number }[];
  /** Ends Nil's swing (a cast takes his hands). */
  cancelSwing(): void;
  /** Athena: empowers Nil's weapon for `ticks`: its next landed attack deals × `mult` (`combat.ts`). */
  empower(ticks: number, mult: number): void;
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
  /**
   * Poseidon: a hit that would cost Nil hearts asks the bubble first. If it was up it pops (re-forming in 20 s) and the
   * result is the i-frames to grant (ticks); 0 means no bubble, the hit lands.
   */
  absorb(): number;
  /** True while Nil is rooted in Chaos's channel (the sim zeroes his movement and attacks). */
  rooted(): boolean;
  /** Nil jumped in mid-air: Iris bursts its wind aura (2026-12-11). */
  airJump(): void;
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
  const P = BOON.poseidon;
  const X = BOON.chaos;
  const C = BOON.chronos;
  const I = BOON.iris;
  const A = BOON.atlas;
  const W = BOON.artemis;
  const s: BoonsState = {
    cd: { q: 0, e: 0, r: 0 }, sealed: {}, swords: [], bolts: [], thrust: null, ra: null, zeusCast: -1, achillesUsed: false, achilles: 0,
    buffer: { q: 0, e: 0, r: 0 }, casts: { q: 0, e: 0, r: 0 },
    shield: { up: run.boons.includes('poseidon'), cd: 0, popped: 1e6, pops: 0 }, chaos: null, chaosUsed: false, chronos: null,
    gusts: [], atlas: null, atlasUsed: false, arrows: [], volley: null, artemisCast: -1,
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
    // The double jump is everyone's (2026-12-11): sealing Iris seals its wind aura, not the jump.
    m.airJumps = base.airJumps;
    m.dash = base.dash;
    m.attackSpeed = isSealed('fenrir') ? trophySpeed(run) : base.attackSpeed;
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
        const r = strike(h, boonValue(run, 'valkyrie'), w.x, first ? 9 : 4);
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
    const r = strike(h, boonValue(run, 'zeus'), nilX());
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
      const r = strike(h, boonValue(run, 'fujin'), x - t.dir, F.knockback);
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
    const pct = raShare(run, host.card.kind === 'void' || host.card.kind === 'god' ? 'void' : 'court');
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

  // ---- Poseidon: a water bubble that takes one hit, then re-forms 20 s later (every level opens with it up).
  const absorb = (): number => {
    if (!owned('poseidon') || !s.shield.up) return 0;
    s.shield.up = false;
    s.shield.cd = secs(boonValue(run, 'poseidon'));
    s.shield.popped = 0;
    s.shield.pops++;
    ev({ kind: 'cue', id: 'boon.poseidon.pop', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.poseidon.pop', x: nilX(), y: feet() - 1 });
    ev({ kind: 'light', x: nilX(), y: feet() - 1, radius: 3, ticks: 30, color: LIGHT.water });
    ev({ kind: 'shake', trauma: 0.2 });
    ev({ kind: 'hitstop', ticks: 4 });
    return P.grace;
  };

  // ---- Q/E · Chaos: Nil is rooted for the channel, then the geyser erupts under him and climbs the whole map.
  const castChaos = (): void => {
    // The column's centre is where the cursor was at the press (no cursor: under Nil).
    s.chaos = { phase: 'channel', tick: 0, x: aim?.x ?? nilX(), hit: [] };
    host.cancelSwing();
    host.pose('castR', X.channel);
    ev({ kind: 'cue', id: 'ability.chaos.charge', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.chaos.charge', x: nilX(), y: feet() });
    ev({ kind: 'playerLight', radius: 6, ticks: X.channel + 40 });
  };

  /** Ends the channel early (nothing is spent): the vfx shows the broken glyph. */
  const breakChaos = (): void => {
    ev({ kind: 'vfx', id: 'boon.chaos.break', x: nilX(), y: feet() });
    host.pose('castR', 1);
    s.chaos = null;
  };

  /** Steps the channel or the eruption; false when the geyser has burned out. */
  const stepChaos = (c: ChaosState, input: PlayerInput): boolean => {
    c.tick++;
    if (c.phase === 'channel') {
      // A jump or dash press, a knock-back, a fall, a seal or Nil out of play breaks it (no use spent).
      if (input.jumpPressed || input.dashPressed || p.knock > 0 || !p.grounded || isSealed('chaos') || !host.canAct()) {
        breakChaos();
        return false;
      }
      if (c.tick % 30 === 0 && c.tick < X.channel) ev({ kind: 'vfx', id: 'boon.chaos.pulse', x: c.x, y: feet(), dir: c.tick / X.channel });
      if (c.tick < X.channel) return true;
      c.phase = 'erupt';
      c.tick = 0;
      s.chaosUsed = true;
      ev({ kind: 'cue', id: 'ability.chaos', x: c.x, y: feet() });
      ev({ kind: 'vfx', id: 'boon.chaos.erupt', x: c.x, y: feet() });
      ev({ kind: 'light', x: c.x, y: feet() - 4, radius: 12, ticks: X.rise + X.hold + X.fade, color: LIGHT.void });
      ev({ kind: 'shake', trauma: 0.8 });
      return true;
    }
    // The front climbs from the floor of the map to its roof in `rise` ticks; each target is hit once as it passes.
    const h = host.mapH();
    const front = h * (1 - Math.min(1, c.tick / X.rise));
    const box: TileBox = { x0: c.x - X.halfWidth, y0: front, x1: c.x + X.halfWidth, y1: h };
    hits.overlapping(box, found);
    let landed = false;
    let killed = false;
    for (const t of [...found]) {
      if (c.hit.includes(t.uid)) continue;
      c.hit.push(t.uid);
      const r = strike(t, boonValue(run, 'chaos'), c.x, X.knockback);
      if (r.taken > 0 || r.killed) {
        landed = true;
        killed ||= r.killed;
        const tc = centre(t.box());
        ev({ kind: 'vfx', id: 'boon.chaos.hit', x: tc.x, y: tc.y });
      }
    }
    if (landed) {
      ev({ kind: 'shake', trauma: killed ? COMBAT.killTrauma : 0.35 });
      ev({ kind: 'hitstop', ticks: killed ? COMBAT.killHitstop : 4 });
    }
    return c.tick < X.rise + X.hold + X.fade;
  };

  // ---- Q/E · Chronos: time stops. Every hostile shot is destroyed; the sim freezes the level, and Nil still attacks.
  const castChronos = (key: SlotKey): void => {
    const stop = secs(boonValue(run, 'chronos'));
    s.chronos = { left: stop, total: stop };
    host.cancelSwing();
    host.pose(key === 'q' ? 'castQ' : 'castE', 40);
    host.invuln(stop + C.grace);
    const gone = host.clearShots();
    ev({ kind: 'cue', id: 'ability.chronos', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.chronos.cast', x: nilX(), y: feet() - 1 });
    ev({ kind: 'light', x: nilX(), y: feet() - 1, radius: 9, ticks: stop, color: LIGHT.clock });
    for (const g of gone.slice(0, 24)) ev({ kind: 'vfx', id: 'boon.chronos.shot', x: g.x, y: g.y });
    ev({ kind: 'shake', trauma: 0.45 });
  };

  /** The distance from (x, y) to the nearest point of `b` (0 inside). */
  const distTo = (b: TileBox, x: number, y: number): number => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));

  // ---- Iris (passive): every air jump bursts a ring of wind round Nil's chest, mild damage and a shove outward.
  const airJump = (): void => {
    if (!usable('iris') || !host.canAct()) return;
    const c = chest();
    let landed = false;
    let killed = false;
    for (const h of [...host.targets()]) {
      const hb = h.box();
      if (distTo(hb, c.x, c.y) > I.radius) continue;
      const r = strike(h, boonValue(run, 'iris'), c.x, I.knockback);
      if (r.taken > 0 || r.killed) {
        landed = true;
        killed ||= r.killed;
        const hc = centre(hb);
        ev({ kind: 'vfx', id: 'boon.iris.hit', x: hc.x, y: hc.y, dir: hc.x >= c.x ? 1 : -1 });
      }
    }
    s.gusts.push({ x: c.x, y: c.y, tick: 0, r: I.radius });
    if (s.gusts.length > 4) s.gusts.shift();
    ev({ kind: 'cue', id: 'ability.iris', x: c.x, y: c.y });
    ev({ kind: 'vfx', id: 'boon.iris.aura', x: c.x, y: c.y, dir: I.radius });
    if (landed) {
      ev({ kind: 'shake', trauma: killed ? COMBAT.killTrauma : 0.22 });
      ev({ kind: 'hitstop', ticks: killed ? COMBAT.killHitstop : I.hitstop });
    }
  };

  // ---- Q/E · Atlas: a short cast, then a huge sphere of crumbling void falls onto the floor under the cursor.
  const castAtlas = (): void => {
    const tx = aim?.x ?? nilX() + p.facing * A.ahead;
    const col = Math.floor(tx);
    let y = Math.floor(aim?.y ?? feet() - 0.5);
    // Inside stone: climb to air; then down to the first solid row (the floor it lands on).
    for (let i = 0; i < 12 && host.solid(col, y); i++) y--;
    let floor = y;
    for (let i = 0; i < A.maxDrop && !host.solid(col, floor); i++) floor++;
    // It forms under any ceiling (a low cave would otherwise burst it on the stone above): the open rows over the floor,
    // up to `height` and its own radius more, set how high it starts (never lower than resting on the floor).
    let open = 0;
    while (open < A.height + A.radius && !host.solid(col, floor - 1 - open)) open++;
    const top = floor - Math.max(A.radius, Math.min(A.height, open - A.radius));
    s.atlas = { phase: 'cast', tick: 0, x: tx, y: top, prevY: top, vy: 0, floor, r: A.radius, blast: A.blast, hit: [], landed: 0 };
    s.atlasUsed = true;
    host.pose('castR', A.cast + 24);
    ev({ kind: 'cue', id: 'ability.atlas', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.atlas.cast', x: nilX(), y: feet() - 1, dir: p.facing });
    ev({ kind: 'vfx', id: 'boon.atlas.mark', x: tx, y: floor, dir: A.blast });
    ev({ kind: 'playerLight', radius: 6, ticks: A.cast + 60 });
  };

  /** The sphere meets the floor (or stone on its way): everything within the blast is struck once. */
  const burstAtlas = (a: AtlasState): void => {
    const x = a.x;
    const y = a.y;
    const r = a.blast;
    hits.overlapping({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, found);
    let killed = false;
    for (const h of [...found]) {
      if (a.hit.includes(h.uid) || distTo(h.box(), x, y) > r) continue;
      a.hit.push(h.uid);
      const res = strike(h, boonValue(run, 'atlas'), x, A.knockback);
      if (res.taken > 0 || res.killed) {
        a.landed++;
        killed ||= res.killed;
        const hc = centre(h.box());
        ev({ kind: 'vfx', id: 'boon.atlas.hit', x: hc.x, y: hc.y, dir: hc.x >= x ? 1 : -1 });
      }
    }
    a.phase = 'burst';
    a.tick = 0;
    ev({ kind: 'cue', id: 'ability.atlas.impact', x, y });
    // `dir` carries the blast's radius in tiles: the view sizes its shockwave and debris to it.
    ev({ kind: 'vfx', id: 'boon.atlas.impact', x, y: y + a.r * 0.6, dir: r });
    ev({ kind: 'light', x, y, radius: r * 3, ticks: A.crater, color: LIGHT.void });
    ev({ kind: 'shake', trauma: 0.95 });
    ev({ kind: 'hitstop', ticks: killed ? 14 : 10 });
  };

  /** Steps the sphere; false when its crater has faded. */
  const stepAtlas = (a: AtlasState): boolean => {
    a.tick++;
    a.prevY = a.y;
    if (a.phase === 'cast') {
      if (a.tick >= A.cast) {
        a.phase = 'fall';
        a.tick = 0;
        ev({ kind: 'cue', id: 'ability.atlas.fall', x: a.x, y: a.y });
        ev({ kind: 'vfx', id: 'boon.atlas.form', x: a.x, y: a.y, dir: a.r });
      }
      return true;
    }
    if (a.phase === 'fall') {
      a.vy += A.gravity / TICK_HZ;
      const ny = a.y + a.vy / TICK_HZ;
      // It bursts with its bottom on the floor, or on any stone its lower edge meets on the way down.
      const bottom = ny + a.r * 0.7;
      if (ny + a.r >= a.floor || host.solid(Math.floor(a.x), Math.floor(bottom))) {
        a.y = Math.min(ny, a.floor - a.r);
        burstAtlas(a);
        return true;
      }
      a.y = ny;
      if (a.tick % 5 === 0) ev({ kind: 'vfx', id: 'boon.atlas.crumble', x: a.x, y: a.y, dir: a.r });
      return true;
    }
    return a.tick < A.crater;
  };

  // ---- Q/E · Athena: the weapon's next attack that lands deals × the track's multiplier (3 at Lv 1).
  const castAthena = (key: SlotKey): void => {
    host.empower(BOON.athena.ticks, boonValue(run, 'athena'));
    host.pose(key === 'q' ? 'castQ' : 'castE', 26);
    ev({ kind: 'cue', id: 'ability.athena', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.athena.cast', x: nilX(), y: feet() - 1, dir: p.facing });
    ev({ kind: 'light', x: nilX(), y: feet() - 1, radius: 4, ticks: 50, color: LIGHT.gilt });
  };

  // ---- Q/E · Artemis: a volley of moonlit arrows fanned round the cursor's heading, each seeking an enemy.
  const castArtemis = (key: SlotKey): void => {
    host.pose(key === 'q' ? 'castQ' : 'castE', 30);
    s.artemisCast = W.cast;
    ev({ kind: 'cue', id: 'ability.artemis', x: nilX(), y: feet() });
    ev({ kind: 'vfx', id: 'boon.artemis.draw', x: nilX(), y: feet() - 1.1, dir: p.facing });
  };

  /** The live enemies nearest Nil within range, nearest first (the arrows share them round). */
  const nearest = (fromX: number, fromY: number): Hittable[] =>
    host.targets()
      .map((h) => ({ h, d: (() => { const c = centre(h.box()); return (c.x - fromX) ** 2 + (c.y - fromY) ** 2; })() }))
      .filter((o) => o.d <= W.range * W.range)
      .sort((a, b) => a.d - b.d || a.h.uid - b.h.uid)
      .map((o) => o.h);

  const loose = (): void => {
    const n = chest();
    const a = aim ?? { x: n.x + p.facing * 6, y: n.y - 2 };
    const count = Math.max(1, Math.round(boonValue(run, 'artemis')));
    s.volley = { left: count, next: 0, n: count, base: Math.atan2(a.y - n.y, a.x - n.x), targets: nearest(n.x, n.y).map((h) => h.uid) };
    ev({ kind: 'vfx', id: 'boon.artemis.loose', x: n.x, y: n.y, dir: p.facing });
    ev({ kind: 'light', x: n.x, y: n.y, radius: 3.5, ticks: 30, color: LIGHT.moon });
  };

  /** Lets the next arrow of the volley go: fanned across `fan` degrees, alternating out from the middle. */
  const nextArrow = (v: VolleyState): void => {
    const i = v.n - v.left;
    v.left--;
    const c = chest();
    // 0, +1, −1, +2, −2 … steps out from the heading, so the fan opens like a hand of cards.
    const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
    const step = v.n > 1 ? (W.fan * Math.PI) / 180 / (v.n - 1) : 0;
    const ang = v.base + k * step;
    const target = v.targets.length ? v.targets[i % v.targets.length]! : 0;
    const sp = W.speed * 0.8;
    s.arrows.push({ x: c.x, y: c.y, prevX: c.x, prevY: c.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, target, tick: 0, idle: 0, trail: [c.x, c.y], i });
  };

  /** Steps one arrow; false when it struck or faded. */
  const stepArrow = (a: ArrowState): boolean => {
    a.tick++;
    a.prevX = a.x;
    a.prevY = a.y;
    let live = a.target ? hits.get(a.target) : undefined;
    if (live && !(live.alive?.() ?? true)) live = undefined;
    if (!live) {
      // Its quarry fell (or there was none): the nearest live enemy in range, else it drifts.
      const next = nearest(a.x, a.y)[0];
      a.target = next?.uid ?? 0;
      live = next;
    }
    const dt = 1 / TICK_HZ;
    if (live) {
      a.idle = 0;
      const c = centre(live.box());
      const want = Math.atan2(c.y - a.y, c.x - a.x);
      const cur = Math.atan2(a.vy, a.vx);
      let d = want - cur;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      // The turn tightens with time (it never orbits a close target); the arrow speeds up as it commits.
      const turn = W.turn * dt * (1 + a.tick / 25);
      const ang = cur + Math.max(-turn, Math.min(turn, d));
      const sp = Math.min(W.speed * 1.5, Math.hypot(a.vx, a.vy) + 40 * dt);
      a.vx = Math.cos(ang) * sp;
      a.vy = Math.sin(ang) * sp;
      const tb = live.box();
      const r = W.reach;
      if (a.x > tb.x0 - r && a.x < tb.x1 + r && a.y > tb.y0 - r && a.y < tb.y1 + r) {
        const res = strike(live, W.damage, a.x - Math.sign(a.vx || 1), 2);
        ev({ kind: 'vfx', id: 'boon.artemis.hit', x: a.x, y: a.y, dir: a.vx >= 0 ? 1 : -1 });
        ev({ kind: 'cue', id: 'ability.artemis.hit', x: a.x, y: a.y });
        if (res.killed) ev({ kind: 'shake', trauma: COMBAT.killTrauma });
        ev({ kind: 'hitstop', ticks: res.killed ? 6 : 1 });
        return false;
      }
    } else {
      // Nothing to seek: it slows, hangs and fades (the user: "the arrows go away after a short while").
      a.idle++;
      a.vx *= 0.97;
      a.vy *= 0.97;
      if (a.idle >= W.life) {
        ev({ kind: 'vfx', id: 'boon.artemis.fade', x: a.x, y: a.y });
        return false;
      }
    }
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.trail.push(a.x, a.y);
    if (a.trail.length > 14) a.trail.splice(0, 2);
    // A seeking arrow gives up after twice the fade time (a target it can never reach).
    return a.tick < W.life * 2;
  };

  const tryCast = (key: AbilityKey, input: PlayerInput): boolean => {
    const id = slotBoon(run, key);
    if (!id || !usable(id) || !host.canAct()) return false;
    // Rooted in Chaos's channel, or time stopped: no other cast (the channel also blocks his weapon and its special).
    if (s.chronos || s.chaos?.phase === 'channel') return false;
    if (key === 'r') {
      if (run.raUsed || s.ra) return false;
      castRa();
      if (run.raUsed) s.casts.r++;
      return true; // a press with nothing alive is used up (not buffered), but Ra is not spent
    }
    if (s.cd[key] > 0) return false;
    // Chaos: once per level, and only standing on something (the channel is stillness).
    if (id === 'chaos' && (s.chaosUsed || s.chaos || !p.grounded)) return false;
    // Atlas: once per level.
    if (id === 'atlas' && (s.atlasUsed || s.atlas)) return false;
    s.cd[key] = boon(id).cooldown ?? 0;
    s.casts[key]++;
    if (id === 'valkyrie') castValkyrie();
    else if (id === 'fujin') castThrust(input);
    else if (id === 'chaos') castChaos();
    else if (id === 'chronos') castChronos(key);
    else if (id === 'atlas') castAtlas();
    else if (id === 'athena') castAthena(key);
    else if (id === 'artemis') castArtemis(key);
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
      if (Number.isFinite(input.aimX) && Number.isFinite(input.aimY)) aim = { x: input.aimX!, y: input.aimY! };
      // Seals and cooldowns.
      let unsealed = false;
      for (const id of Object.keys(s.sealed) as BoonId[]) {
        const e = s.sealed[id]!;
        if (e.left > 0 && --e.left === 0) unsealed = true;
      }
      if (unsealed) refresh();
      for (const k of KEYS) if (s.cd[k] > 0) s.cd[k]--;
      // Poseidon: a popped bubble counts down to its re-forming; a boon granted mid-level starts up.
      if (s.shield.cd > 0 && --s.shield.cd === 0 && owned('poseidon')) {
        ev({ kind: 'cue', id: 'boon.poseidon.ready', x: nilX(), y: feet() });
        ev({ kind: 'vfx', id: 'boon.poseidon.ready', x: nilX(), y: feet() - 1 });
      }
      if (s.shield.popped < 1e6) s.shield.popped++;
      s.shield.up = owned('poseidon') && s.shield.cd === 0;
      // Chronos: time runs back in when its seconds are up.
      if (s.chronos && --s.chronos.left <= 0) {
        s.chronos = null;
        ev({ kind: 'cue', id: 'ability.chronos.end', x: nilX(), y: feet() });
        ev({ kind: 'vfx', id: 'boon.chronos.end', x: nilX(), y: feet() - 1 });
      }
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
      if (s.chaos && !stepChaos(s.chaos, input)) s.chaos = null;
      for (let i = s.swords.length - 1; i >= 0; i--) if (!stepSword(s.swords[i]!)) s.swords.splice(i, 1);
      for (let i = s.bolts.length - 1; i >= 0; i--) if (!stepBolt(s.bolts[i]!)) s.bolts.splice(i, 1);
      for (let i = s.gusts.length - 1; i >= 0; i--) if (++s.gusts[i]!.tick > I.life) s.gusts.splice(i, 1);
      if (s.atlas && !stepAtlas(s.atlas)) s.atlas = null;
      if (s.artemisCast >= 0 && --s.artemisCast < 0) loose();
      if (s.volley) {
        const v = s.volley;
        if (--v.next <= 0) {
          nextArrow(v);
          v.next = W.stagger;
        }
        if (v.left <= 0) s.volley = null;
      }
      for (let i = s.arrows.length - 1; i >= 0; i--) if (!stepArrow(s.arrows[i]!)) s.arrows.splice(i, 1);
      if (s.ra && ++s.ra.tick >= BOON.ra.windup) {
        s.ra = null;
        raBlast();
      }
      // Achilles: a drop below 20% of max (and still standing) → 3 s invulnerable, once per level.
      if (s.achilles > 0) s.achilles--;
      if (run.hearts < lastHearts && run.hearts > 0 && !s.achillesUsed && owned('achilles') && run.hearts < BOON.achillesFrac * run.maxHearts) {
        s.achillesUsed = true;
        s.achilles = secs(boonValue(run, 'achilles'));
        host.invuln(s.achilles);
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
    absorb,
    rooted: () => s.chaos?.phase === 'channel',
    airJump,
    slot(key) {
      const id = slotBoon(run, key);
      if (!id || !owned(id)) return { boon: null, state: 'unclaimed', cooldown: 0, secs: 0 };
      const sl = s.sealed[id];
      if (sl && sl.left > 0) return { boon: id, state: 'sealed', cooldown: sl.left / sl.total, secs: Math.ceil(sl.left / 120) };
      if (key === 'r') return run.raUsed ? { boon: id, state: 'spent', cooldown: 1, secs: 0 } : { boon: id, state: 'ready', cooldown: 0, secs: 0 };
      if (id === 'atlas') return s.atlasUsed ? { boon: id, state: 'spent', cooldown: 1, secs: 0 } : { boon: id, state: 'ready', cooldown: 0, secs: 0 };
      if (id === 'chaos') {
        // The channel drains the card; once the geyser is up the card is spent for the level.
        if (s.chaos?.phase === 'channel') return { boon: id, state: 'cooling', cooldown: 1 - s.chaos.tick / X.channel, secs: Math.ceil((X.channel - s.chaos.tick) / 120) };
        if (s.chaosUsed) return { boon: id, state: 'spent', cooldown: 1, secs: 0 };
        return { boon: id, state: 'ready', cooldown: 0, secs: 0 };
      }
      const total = boon(id).cooldown ?? 1;
      const left = Math.min(s.cd[key], total);
      return left > 0 ? { boon: id, state: 'cooling', cooldown: left / total, secs: Math.ceil(left / 120) } : { boon: id, state: 'ready', cooldown: 0, secs: 0 };
    },
    hashString() {
      const sealed = Object.entries(s.sealed).map(([k, v]) => `${k}${v!.left}`).join(',');
      const bolts = s.bolts.map((b) => `${b.x.toFixed(3)},${b.y.toFixed(3)},${b.hits}`).join(';');
      const atlas = s.atlas ? `${s.atlas.phase}${s.atlas.tick}:${s.atlas.y.toFixed(3)}:${s.atlas.hit.length}` : '-';
      const arrows = s.arrows.map((a) => `${a.x.toFixed(3)},${a.y.toFixed(3)},${a.target}`).join(';');
      const extra = `${s.shield.cd},${s.shield.pops}|${s.chaos ? `${s.chaos.phase}${s.chaos.tick}:${s.chaos.hit.length}` : '-'},${s.chaosUsed}|${s.chronos?.left ?? -1}|${atlas},${s.atlasUsed}|${arrows}|${s.volley?.left ?? -1},${s.artemisCast}|${s.gusts.length}`;
      return `${s.cd.q},${s.cd.e}|${s.thrust ? `${s.thrust.tick}:${s.thrust.hit.length}` : '-'}|${sealed}|${s.swords.map((w) => w.strikes).join(',')}|${bolts}|${s.ra?.tick ?? -1}|${s.achilles}|${run.raUsed}|${extra}`;
    },
  };
}
