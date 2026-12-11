/**
 * Nil's shots (the user, 2026-12-08: a card-throwing weapon, and a staff that shoots "semi magic missile style"
 * projectiles): the Cards' thrown cards and the Staff's magic missiles, loosed by a swing when its startup ends
 * (`SwingDef.shot`, `combat.ts`). A shot flies straight (a card) or bends toward the nearest enemy inside a cone ahead
 * of it at a limited turn rate (a missile: it pulls away slowly and gathers speed), dies on stone, and on the first
 * hittable it meets: one hit through the §7.1 pipeline (crits, the bonus bucket, the target's defense), with a beat
 * (`ShotDef.hitstop`) and the weapon's own impact effect. The state is what the view draws; effects are `vfx` events
 * (`<weapon>.shot|hit|stick|fizzle`) and cues (`weapon.<weapon>.throw|hit|stick`). A shot with a `blast` bursts
 * where it ends, however it ends (`<weapon>.blast`, `<weapon>.blasthit`). Pure: no randomness beyond the crit roll
 * the pipeline already uses.
 */
import type { HitInfo, Rng, RunState, ShotDef, SimEvent } from '../../schema/index.ts';
import { DT } from '../platformer/controller.ts';
import { COMBAT } from '../tuning.ts';
import { damageMods, resolveDamage } from './damage.ts';
import type { HitRegistry, Hittable, TileBox } from './hits.ts';

/** Trail points kept (one per tick, newest last). */
const TRAIL = 12;
/** A shot never moves more than this many tiles in one step (it cannot skip over a small body). */
const MAX_STEP = 0.22;

export interface Shot {
  readonly id: number;
  readonly def: ShotDef;
  /** The weapon that loosed it (its effect and cue ids). */
  readonly weapon: string;
  x: number;
  y: number;
  /** Where it was at the start of this tick (render interpolation). */
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  /** Heading (radians; 0 = right, y down). */
  a: number;
  /** Ticks flown. */
  t: number;
  /** +1 / −1: the way Nil faced (the view mirrors by it). */
  readonly dir: 1 | -1;
  /** The weapon's size at the throw (Size Charms). */
  readonly scale: number;
  /** Its own curve (rad/s; 0 = straight). */
  readonly turn: number;
  /** The enemy it bends toward (a uid), or 0. */
  target: number;
  alive: boolean;
  /** Recent positions, newest last (x, y pairs). */
  readonly trail: number[];
  /** The swing that loosed it (0 = none): Athena's empowered swing boosts every shot it threw. */
  readonly swing: number;
}

export interface ShotsState {
  readonly list: Shot[];
  /** Shots loosed, this level (tests, debug). */
  fired: number;
}

export interface ShotsHost {
  readonly run: RunState;
  readonly hits: HitRegistry;
  readonly rng: Rng;
  tick(): number;
  event(e: SimEvent): void;
  /** The tile at (tx, ty) blocks shots (full-grid tiles). */
  solid(tx: number, ty: number): boolean;
  /** The weapon's size (Size Charms, `weaponScale`). */
  scale(): number;
  /** The cursor (full-grid tiles), or null when there is none: a cursor-homing shot bends toward it. */
  aim(): { x: number; y: number } | null;
  /** A hit landed (the weapon counts it and runs its `onHit` hook with the damage taken) at (x, y), from `swing`'s shot. */
  landed(taken: number, swing: number, x: number, y: number): void;
  /** The damage multiplier for a shot of `swing` (the Boon of Athena's empowered attack; 1 when none). */
  boost?(swing: number): number;
}

export interface ShotsRuntime {
  readonly state: ShotsState;
  /** Looses `def.count` shots from (x, y) along `angle` (radians), fanned `def.spreadDeg` apart, thrown by `swing`. */
  fire(weapon: string, def: ShotDef, x: number, y: number, angle: number, dir: 1 | -1, swing?: number): void;
  /** One tick: the homing, the flight, the hits. */
  step(): void;
  /** For the sim's determinism hash. */
  hashString(): string;
}

const DEG = Math.PI / 180;
const fold = (a: number): number => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

export function createShots(host: ShotsHost): ShotsRuntime {
  const { run, hits } = host;
  const state: ShotsState = { list: [], fired: 0 };
  const found: Hittable[] = [];
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let nextId = 1;
  const ev = (e: SimEvent): void => host.event(e);

  /** Something a missile may chase: a living thing with hit points that is not a fixture. */
  const chaseable = (h: Hittable): boolean => h.hp !== undefined && !h.surface && (h.alive?.() ?? true) && h.hp() > 0;

  /** The nearest chaseable inside the cone ahead of the shot (a held target inside twice the cone), or null. */
  const seek = (s: Shot): Hittable | null => {
    const hm = s.def.homing!;
    const held = s.target ? hits.get(s.target) : undefined;
    const cone = hm.cone * DEG;
    let best: Hittable | null = null;
    let bestD = hm.range * hm.range;
    const consider = (h: Hittable, wide: number): void => {
      if (!chaseable(h)) return;
      const b = h.box();
      const tx = (b.x0 + b.x1) / 2;
      const ty = (b.y0 + b.y1) / 2;
      const dx = tx - s.x;
      const dy = ty - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > bestD) return;
      if (Math.abs(fold(Math.atan2(dy, dx) - s.a)) > wide) return;
      best = h;
      bestD = d2;
    };
    if (held) consider(held, cone * 2);
    if (best) return best;
    for (const h of hits.all()) consider(h, cone);
    return best;
  };

  /** The pipeline's modifiers for one of `s`'s hits, with its swing's boost (Athena) when it has one. */
  const boosted = (s: Shot): ReturnType<typeof damageMods> => {
    const mods = damageMods({ run, levelTick: host.tick() });
    const mult = host.boost?.(s.swing) ?? 1;
    return mult === 1 ? mods : { ...mods, mult };
  };

  /** The shot's blast where it ends (x, y): every hittable in the radius but the one it struck (`spared`). */
  const explode = (s: Shot, x: number, y: number, spared: number): void => {
    const bl = s.def.blast;
    if (!bl) return;
    const r = bl.radius * s.scale;
    box.x0 = x - r;
    box.y0 = y - r;
    box.x1 = x + r;
    box.y1 = y + r;
    hits.overlapping(box, found);
    let stop = 0;
    for (const h of [...found]) {
      if (h.uid === spared) continue;
      const hb = h.box();
      if (Math.hypot(Math.max(hb.x0 - x, 0, x - hb.x1), Math.max(hb.y0 - y, 0, y - hb.y1)) > r) continue;
      const mods = boosted(s);
      const roll = mods.critChance > 0 ? host.rng.next() : 1;
      const out = resolveDamage(bl.damage, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
      const res = h.onHit({ damage: out.damage, source: 'ability', fromX: x, crit: out.crit, stagger: false, breaksShield: false, knockback: bl.knockback });
      if (res.blocked) continue;
      const cxh = (hb.x0 + hb.x1) / 2;
      const cyh = (hb.y0 + hb.y1) / 2;
      host.landed(res.taken, s.swing, cxh, cyh);
      ev({ kind: 'cue', id: `weapon.${s.weapon}.blasthit`, x: cxh, y: cyh });
      if (res.killed) ev({ kind: 'cue', id: 'player.kill', x: cxh, y: cyh });
      ev({ kind: 'vfx', id: `${s.weapon}.blasthit`, x: cxh, y: cyh, dir: cxh >= x ? 1 : -1 });
      if (out.crit) ev({ kind: 'vfx', id: 'hit.crit', x: cxh, y: cyh });
      stop = Math.max(stop, res.killed ? COMBAT.killHitstop : 2);
    }
    ev({ kind: 'cue', id: `weapon.${s.weapon}.blast`, x, y });
    // `dir` carries the blast's radius in tiles: the view draws it to that.
    ev({ kind: 'vfx', id: `${s.weapon}.blast`, x, y, dir: r });
    ev({ kind: 'shake', trauma: COMBAT.hitTrauma * 0.5 });
    if (stop > 0) ev({ kind: 'hitstop', ticks: stop });
  };

  const die = (s: Shot, how: 'hit' | 'stick' | 'fizzle'): void => {
    s.alive = false;
    if (how === 'hit') return;
    ev({ kind: 'cue', id: `weapon.${s.weapon}.${how}`, x: s.x, y: s.y });
    ev({ kind: 'vfx', id: `${s.weapon}.${how}`, x: s.x, y: s.y, dir: Math.cos(s.a) >= 0 ? 1 : -1 });
    // In stone it bursts just short of the wall's face, so the blast reaches the room and not the rock.
    if (how === 'stick') explode(s, s.x - Math.cos(s.a) * 0.3, s.y - Math.sin(s.a) * 0.3, 0);
    else explode(s, s.x, s.y, 0);
  };

  /** The shot meets `h`: one hit through the pipeline. Returns true when it is spent. */
  const strike = (s: Shot, h: Hittable): boolean => {
    const mods = boosted(s);
    const roll = mods.critChance > 0 ? host.rng.next() : 1;
    const out = resolveDamage(s.def.damage, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
    const info: HitInfo = {
      damage: out.damage, source: 'projectile', dir: 'side', fromX: s.x - Math.cos(s.a) * 1.2, crit: out.crit,
      stagger: false, breaksShield: false, knockback: s.def.knockback,
    };
    const hb = h.box();
    const px = Math.max(hb.x0, Math.min(hb.x1, s.x));
    const py = Math.max(hb.y0, Math.min(hb.y1, s.y));
    const r = h.onHit(info);
    s.alive = false;
    if (r.blocked) {
      ev({ kind: 'cue', id: `weapon.${s.weapon}.clang`, x: px, y: py });
      ev({ kind: 'vfx', id: 'hit.clang', x: px, y: py, dir: s.dir });
      ev({ kind: 'hitstop', ticks: s.def.hitstop });
      explode(s, px, py, h.uid);
      return true;
    }
    host.landed(r.taken, s.swing, px, py);
    ev({ kind: 'cue', id: `weapon.${s.weapon}.hit`, x: px, y: py });
    if (r.killed) ev({ kind: 'cue', id: 'player.kill', x: px, y: py });
    ev({ kind: 'vfx', id: `${s.weapon}.hit`, x: px, y: py, dir: Math.cos(s.a) >= 0 ? 1 : -1 });
    if (out.crit) ev({ kind: 'vfx', id: 'hit.crit', x: px, y: py });
    ev({ kind: 'hitstop', ticks: r.killed ? COMBAT.killHitstop : s.def.hitstop });
    ev({ kind: 'shake', trauma: r.killed ? COMBAT.killTrauma : COMBAT.hitTrauma * 0.6 * Math.min(1, s.def.hitstop / 2) });
    explode(s, px, py, h.uid);
    return true;
  };

  const advance = (s: Shot): void => {
    s.prevX = s.x;
    s.prevY = s.y;
    s.t++;
    const d = s.def;
    if (s.turn) s.a += s.turn * DT;
    const cur = d.homing?.cursor ? host.aim() : null;
    if (cur) {
      // Homing on the cursor: it bends toward it at its turn rate and flies on straight once it is on it (it never orbits).
      const dx = cur.x - s.x;
      const dy = cur.y - s.y;
      s.target = 0;
      if (dx * dx + dy * dy > 0.9) {
        const max = d.homing!.turn * DT;
        s.a += Math.max(-max, Math.min(max, fold(Math.atan2(dy, dx) - s.a)));
      }
    } else if (d.homing) {
      const t = seek(s);
      s.target = t ? t.uid : 0;
      if (t) {
        const b = t.box();
        const want = Math.atan2((b.y0 + b.y1) / 2 - s.y, (b.x0 + b.x1) / 2 - s.x);
        const max = d.homing.turn * DT;
        s.a += Math.max(-max, Math.min(max, fold(want - s.a)));
      }
    }
    const k = d.launch === undefined ? 1 : d.launch + (1 - d.launch) * Math.min(1, s.t / Math.max(1, d.gather ?? 1));
    const sp = d.speed * k;
    s.vx = Math.cos(s.a) * sp;
    s.vy = Math.sin(s.a) * sp;
    const steps = Math.max(1, Math.ceil((sp * DT) / MAX_STEP));
    const r = d.radius * s.scale;
    for (let i = 0; i < steps && s.alive; i++) {
      s.x += (s.vx * DT) / steps;
      s.y += (s.vy * DT) / steps;
      if (host.solid(Math.floor(s.x), Math.floor(s.y))) {
        die(s, 'stick');
        break;
      }
      box.x0 = s.x - r;
      box.x1 = s.x + r;
      box.y0 = s.y - r;
      box.y1 = s.y + r;
      hits.overlapping(box, found);
      const h = found[0];
      if (h && strike(s, h)) break;
    }
    if (s.alive && s.t >= d.life) die(s, 'fizzle');
    if (s.alive) {
      s.trail.push(s.x, s.y);
      while (s.trail.length > TRAIL * 2) s.trail.splice(0, 2);
    }
  };

  return {
    state,
    fire(weapon, def, x, y, angle, dir, swing = 0) {
      const n = Math.max(1, def.count);
      const k = host.scale();
      for (let i = 0; i < n; i++) {
        // A fixed quasi-random pattern (the golden angle round a sine), so a stream scatters and curves the same way every run.
        const q = state.fired;
        const a = angle + (i - (n - 1) / 2) * def.spreadDeg * DEG + (def.jitterDeg ?? 0) * DEG * Math.sin(q * 2.399963);
        const sp = def.speed * (def.launch ?? 1);
        state.list.push({
          id: nextId++, def, weapon, x, y, prevX: x, prevY: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a, t: 0, dir, scale: k,
          turn: (def.curve ?? 0) * Math.sin(q * 3.1 + 0.7), target: 0, alive: true, trail: [x, y], swing,
        });
        state.fired++;
      }
      ev({ kind: 'cue', id: `weapon.${weapon}.throw`, x, y });
      ev({ kind: 'vfx', id: `${weapon}.shot`, x, y, dir: Math.cos(angle) >= 0 ? 1 : -1 });
    },
    step() {
      for (const s of state.list) if (s.alive) advance(s);
      for (let i = state.list.length - 1; i >= 0; i--) if (!state.list[i]!.alive) state.list.splice(i, 1);
    },
    hashString() {
      return `${state.fired}:${state.list.map((s) => `${s.x.toFixed(3)},${s.y.toFixed(3)}`).join(';')}`;
    },
  };
}
