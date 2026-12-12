/**
 * The actor runtime (P2-T07, ARCHITECTURE §4.2): enemies, hazard actors and bosses. Each tick, per actor: timers →
 * the brain (`EnemyBrain.tick`, or the shared boss machine in `boss.ts`; skipped while stunned) → the framework
 * integrates and collides (gravity, Celeste-style moves against the tile map unless `collides` is false) → contact
 * damage. Hits come in through the hittable registry (`hits.ts`): the brain's `onHit` adjusts them, then HP,
 * the white flash, §7.1 knockback and stagger, death (the death clip, gold, a kill) for enemies; the phase roar and
 * the defeat for bosses. Projectiles live in `projectiles.ts`. Light is presentation only (`ActorView.light`, events).
 *
 * Space: full-grid tiles (frame included), y down; an actor's (x, y) is its bottom-centre, Nil's is centre / feet.
 * Unregistered enemy ids play as placeholders (`actorsPlaceholder.ts`), unregistered boss ids as the test boss.
 * Pure.
 */
import type { Registry } from '../../content/registry.ts';
import { BOSS_IDS } from '../../content/roster.ts';
import { testBossFor } from '../../content/core/testBoss.ts';
import type { Rng as CoreRng } from '../../core/rng.ts';
import type {
  Actor, ActorContext, ActorView, BossDef, EnemyBrain, EnemyDef, EnemyRole, EntityProps, HitInfo, PlayerView, ProjectileSpec,
  PxBox, Rng, RunState, SimEvent, SizeClass,
} from '../../schema/index.ts';
import { moveX, moveY, onGround as bodyOnGround, overlapsSolid, SUB, type Body } from '../platformer/collide.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { tierOf } from '../deck/deck.ts';
import { ACTORS, COMBAT, DECK, OBJECTIVES, TICK_HZ } from '../tuning.ts';
import { placeholderDef } from './actorsPlaceholder.ts';
import { bossInvulnerable, createBossRun, hitBoss, tickBoss, type BossRun, type BossStage } from './boss.ts';
import { GLYPH_TILE } from './build.ts';
import { knockbackFor, pxBoxToTiles, type HitRegistry, type HitResult, type TileBox } from './hits.ts';
import { Projectiles } from './projectiles.ts';

const DT = 1 / TICK_HZ;
const TS = 16;

/** One live actor as the view and tests see it (the `Actor` contract plus framework fields). */
export interface ActorRecord<S = unknown> extends Actor<S> {
  readonly kind: 'enemy' | 'boss';
  readonly name: string;
  readonly role: EnemyRole | 'boss';
  readonly size: SizeClass;
  readonly view: ActorView;
  /** Hurtbox (px, bottom-centre, facing right). */
  readonly hitbox: PxBox;
  readonly props: EntityProps;
  /** Where it spawned (full-grid tiles): "returns home". */
  readonly homeX: number;
  readonly homeY: number;
  /** Position at the start of this tick (render interpolation). */
  prevX: number;
  prevY: number;
  /** Ticks the current `anim` has played (the view picks the frame from the clip's fps). */
  animTick: number;
  /** White-flash ticks left (§3.3). */
  flash: number;
  /** > 0 while the death clip plays (harmless, unhittable); removed at 0. */
  dying: number;
  /** Ticks left of a grenade's stun (the Staff's): frozen like any stun, and its body is harmless meanwhile. */
  numb: number;
  /** True when no pack registered the id (a placeholder or the test boss). */
  readonly placeholder: boolean;
  /** The actor that spawned it (summon caps), 0 = the level. */
  readonly parent: number;
  /** Bosses: the shared machine's stage; null for enemies. */
  readonly stage: BossStage | null;
}

/** The boss bar's data (`store.bossBar` reads it; T13 draws it). */
export interface BossBarState {
  readonly uid: number;
  readonly id: string;
  readonly name: string;
  readonly hp: number;
  readonly max: number;
  readonly phase: number;
  /** HP fractions where phases 2… begin (bar notches). */
  readonly notches: readonly number[];
  readonly bar: 'modest' | 'wide';
  readonly stage: BossStage;
  /** Ticks left of the bar's flash (the phase roar). */
  readonly flash: number;
}

/** What the actor runtime needs from the level sim. */
export interface ActorHost {
  readonly map: TileMap;
  readonly reg: Registry;
  readonly run: RunState;
  readonly hits: HitRegistry;
  /** The `actors:<card>` stream. */
  readonly rng: CoreRng;
  tick(): number;
  /** Nil, read-only (centre x, feet y; full-grid tiles). */
  player(): PlayerView;
  event(e: SimEvent): void;
  /** An enemy hit on Nil (`LevelSim.attackNil`). */
  attackNil(box: TileBox, hearts: number, fromX: number): boolean;
  /** Adds (vx, vy) tiles/s to Nil for `ticks` (no damage). */
  pushNil(vx: number, vy: number, ticks: number): void;
  /** Gust zones (P2-T08); calm when absent. */
  windAt?(x: number, y: number): number;
  /** Nil's side of the God's Flip (P2-T08); actors flip here. */
  flipNil?(inverted: boolean): void;
  /** A boss fell (the sim opens the exit once the seals are gone too). */
  bossDefeated?(id: string): void;
  /** An enemy died (P2-T08: a bearer drops its seal here, nests count hatchlings, arenas count wave kills). */
  killed?(a: ActorRecord): void;
  /** P2-T08: drives an enemy this tick instead of its brain (a Pip-Bearer's flee); true when it did. */
  steer?(a: ActorRecord, ctx: ActorContext): boolean;
  /** An enemy or boss (not a hazard) took `taken` damage from Nil: the void bar fills on it (`rage.ts`). */
  dealt?(a: ActorRecord, taken: number): void;
}

interface Live<S = unknown> extends ActorRecord<S> {
  onGround: boolean;
  stage: BossStage | null;
  readonly body: Body;
  readonly brain: EnemyBrain<S> | null;
  readonly boss: BossRun | null;
  readonly gold: number;
  readonly contactDamage: number;
  readonly knockResist: number;
  lastAnim: string;
  syncX: number;
  syncY: number;
  readonly box: TileBox;
}

/** Adapts the core RNG class to the schema's `Rng`. */
export function schemaRng(r: CoreRng): Rng {
  return { next: () => r.next(), int: (lo, hi) => r.intRange(lo, hi), chance: (p) => r.chance(p), pick: (items) => items[r.int(items.length)]! };
}

/** Is `id` a boss id (the BIBLE's seven, or the core test boss)? */
export const isBossId = (id: string): boolean => (BOSS_IDS as readonly string[]).includes(id) || id === 'test-boss';

/** Clear sight between two points (tiles): no solid tile on the segment (sampled every quarter tile). */
export function sightClear(map: TileMap, x0: number, y0: number, x1: number, y1: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (map.solid(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t))) return false;
  }
  return true;
}

export class ActorSystem {
  readonly list: Live[] = [];
  readonly projectiles: Projectiles;
  /** Bumped on every `setTile` (the view refreshes `edited` cells). */
  tileVersion = 0;
  readonly edited: [number, number][] = [];
  /** God's Flip: gravity inverted for grounded actors. */
  inverted = false;
  private readonly restores: { i: number; t: T; at: number }[] = [];
  private cur: Live | null = null;
  readonly ctx: ActorContext;

  constructor(private readonly host: ActorHost) {
    const self = this;
    const map = host.map;
    const contactBuf: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
    this.projectiles = new Projectiles({
      map, hits: host.hits, event: (e) => host.event(e), attackNil: (b, h, x) => host.attackNil(b, h, x),
      nilAt: () => {
        const p = host.player();
        return { x: p.x, y: p.y - 0.66 };
      },
      ownerAt: (uid) => {
        const a = this.list.find((l) => l.uid === uid && !l.dead);
        return a ? { x: a.x, y: a.y - a.hitbox.h / 32 } : null;
      },
      cueOf: (uid) => {
        const a = this.list.find((l) => l.uid === uid);
        return a ? (a.kind === 'boss' ? `boss.${a.defId}` : `enemy.${a.defId}`) : null;
      },
      setTile: (tx, ty, g, ticks) => this.setTile(tx, ty, g, ticks),
      uid: () => host.hits.uid(),
    });
    this.ctx = {
      get tick() {
        return host.tick();
      },
      rng: schemaRng(host.rng),
      get player() {
        return host.player();
      },
      solid: (tx, ty) => map.solid(tx, ty),
      ground: (tx, ty) => map.solid(tx, ty) || map.oneWay(tx, ty),
      sightClear: (x0, y0, x1, y1) => sightClear(map, x0, y0, x1, y1),
      attackBox(actor, box, hearts) {
        const a = actor as Live;
        if (a.dying > 0 || (a.boss && bossInvulnerable(a.boss))) return;
        host.attackNil(pxBoxToTiles(a.x, a.y, a.facing, box, contactBuf), hearts, a.x);
      },
      shoot: (spec: ProjectileSpec) => void this.projectiles.fire(spec, self.cur?.uid ?? 0),
      push: (vx, vy, ticks) => host.pushNil(vx, vy, ticks),
      windAt: (x, y) => host.windAt?.(x, y) ?? 0,
      spawn(enemyId, x, y) {
        const parent = self.cur?.uid ?? 0;
        if (parent && self.list.filter((l) => l.parent === parent && !l.dead).length >= ACTORS.summonCap) return;
        self.spawn(enemyId, x, y, {}, parent);
      },
      emit: (e) => host.event(e),
      setTile: (tx, ty, glyph, ticks) => this.setTile(tx, ty, glyph, ticks),
      flipGravity: (inv) => {
        this.inverted = inv;
        host.flipNil?.(inv);
      },
      run: host.run,
    };
  }

  /** Spawns an enemy or boss by id standing at (x, feet) in full-grid tiles. Returns the record, or null. */
  spawn(id: string, x: number, y: number, props: EntityProps = {}, parent = 0): ActorRecord | null {
    const reg = this.host.reg;
    const bossDef = reg.boss(id) ?? (isBossId(id) ? testBossFor(id) : undefined);
    if (bossDef) return this.add(id, bossDef, null, x, y, props, parent, !reg.boss(id));
    const def = reg.enemy(id) ?? placeholderDef(id, reg.roster(id), props);
    return this.add(id, null, def, x, y, props, parent, !reg.enemy(id));
  }

  private add(id: string, bdef: BossDef | null, edef: EnemyDef | null, x: number, y: number, props: EntityProps, parent: number, placeholder: boolean): ActorRecord {
    const { hits, run } = this.host;
    const tier = tierOf(run.n);
    const hitbox = (bdef ?? edef)!.hitbox;
    const role: EnemyRole | 'boss' = edef ? edef.role : 'boss';
    const scale = bdef ? (bdef.kind === 'court' ? DECK.hpMults[tier] : 1) : role === 'hazard' ? 1 : DECK.hpMults[tier];
    // P2-T08: a nest's hatchling has half HP and pays nothing (BIBLE §6.2).
    const hatch = props['hatchling'] === true;
    const maxHp = Math.max(1, Math.round((bdef ?? edef)!.hp * scale * (hatch ? OBJECTIVES.hatchlingHp : 1)));
    const w = Math.max(2, Math.round((hitbox.w * SUB) / TS));
    const h = Math.max(2, Math.round((hitbox.h * SUB) / TS));
    const body: Body = { x: Math.round(x * SUB - w / 2), y: Math.round(y * SUB - h), w, h, remX: 0, remY: 0 };
    const facing: 1 | -1 = props['facing'] === -1 || props['facing'] === 'left' ? -1 : 1;
    const a: Live = {
      uid: hits.uid(), defId: id, kind: bdef ? 'boss' : 'enemy', name: (bdef ?? edef)!.name, role,
      size: edef ? edef.size : 'L', view: (bdef ?? edef)!.view, hitbox, props, homeX: x, homeY: y,
      x, y, prevX: x, prevY: y, vx: 0, vy: 0, gravity: role === 'flitter' ? 0 : 1, collides: true, facing,
      hp: maxHp, maxHp, onGround: false, anim: 'idle', animTick: 0, stun: 0, numb: 0, dead: false, flash: 0, dying: 0,
      placeholder, parent, stage: null, state: undefined,
      body, brain: (edef?.brain as EnemyBrain<unknown> | undefined) ?? null, boss: bdef ? createBossRun(bdef as BossDef<unknown>) : null,
      gold: edef && !hatch ? edef.gold : 0, contactDamage: (bdef ?? edef)!.contactDamage, knockResist: edef ? edef.knockback : 0,
      lastAnim: 'idle', syncX: x, syncY: y, box: { x0: 0, y0: 0, x1: 0, y1: 0 },
    };
    a.onGround = bodyOnGround(this.host.map, body);
    this.cur = a;
    a.state = a.boss ? a.boss.def.brain.init(a, this.ctx) : a.brain!.init(a, this.ctx);
    this.cur = null;
    a.stage = a.boss?.stage ?? null;
    const pogo = (bdef ? true : (edef!.pogo ?? true));
    hits.add({
      uid: a.uid,
      box: () => pxBoxToTiles(a.x, a.y, a.facing, a.hitbox, a.box),
      pogo,
      surface: role === 'hazard',
      boss: !!bdef,
      hp: () => a.hp,
      maxHp: () => a.maxHp,
      alive: () => !a.dead && a.dying === 0,
      onHit: (hit) => this.hit(a, hit),
      stun: (ticks) => {
        if (a.boss || a.role === 'hazard' || a.dead || a.dying > 0) return false;
        a.stun = Math.max(a.stun, ticks);
        a.numb = Math.max(a.numb, ticks);
        a.vx = 0;
        return true;
      },
    });
    this.list.push(a);
    return a;
  }

  private hit(a: Live, hit: HitInfo): HitResult {
    const ctx = this.ctx;
    this.cur = a;
    let r: HitResult;
    if (a.boss) {
      r = hitBoss(a, a.boss, hit, ctx);
      a.stage = a.boss.stage;
    } else {
      const taken = a.brain!.onHit ? a.brain!.onHit(a, hit, ctx) : hit.damage;
      if (taken <= 0) r = { taken: 0, killed: false, blocked: hit.damage > 0 };
      else {
        a.hp = Math.max(0, a.hp - taken);
        r = { taken, killed: a.hp <= 0 };
      }
    }
    if (r.taken > 0) {
      a.flash = COMBAT.flashTicks;
      if (a.role !== 'hazard') this.host.dealt?.(a, r.taken);
      if (!a.boss) {
        const kb = knockbackFor(a.size, hit, a.x, a.knockResist);
        if (kb.vx !== 0) a.vx = kb.vx;
        a.stun = Math.max(a.stun, kb.stun);
        this.host.event({ kind: 'cue', id: `enemy.${a.defId}.hurt`, x: a.x, y: a.y - 1 });
        if (r.killed) this.kill(a);
      }
    }
    this.cur = null;
    return r;
  }

  /** Death: the clip, `onDeath`, gold and a kill (minions and hazards pay nothing and count no kill). */
  private kill(a: Live): void {
    a.hp = 0;
    a.dying = ACTORS.deathTicks;
    a.anim = 'death';
    a.vx = 0;
    a.stun = 0;
    a.numb = 0;
    const { run } = this.host;
    a.brain?.onDeath?.(a, this.ctx);
    this.host.killed?.(a);
    const y = a.y - a.hitbox.h / 32;
    this.host.event({ kind: 'cue', id: `enemy.${a.defId}.die`, x: a.x, y });
    this.host.event({ kind: 'vfx', id: `enemy.${a.defId}.death`, x: a.x, y, dir: a.facing });
    if (a.role !== 'minion' && a.role !== 'hazard' && a.props['hatchling'] !== true) {
      run.stats.kills++;
      if (a.gold > 0) {
        run.gold += a.gold;
        run.stats.goldEarned += a.gold;
        this.host.event({ kind: 'cue', id: 'level.coin', x: a.x, y });
        this.host.event({ kind: 'vfx', id: 'gold.pop', x: a.x, y, dir: a.gold });
      }
    }
  }

  /** A boss's defeat beat ended: shatter into cards, gold, hearts, exit. */
  private defeat(a: Live): void {
    const def = a.boss!.def;
    const { run } = this.host;
    a.dead = true;
    const y = a.y - a.hitbox.h / 32;
    this.host.event({ kind: 'vfx', id: `boss.${a.defId}.shatter`, x: a.x, y, dir: a.facing });
    this.host.event({ kind: 'shake', trauma: 0.6 });
    this.host.event({ kind: 'cue', id: `boss.${a.defId}.shatter`, x: a.x, y });
    if (def.gold > 0) {
      run.gold += def.gold;
      run.stats.goldEarned += def.gold;
    }
    run.hearts = Math.min(run.maxHearts, run.hearts + def.heal);
    this.host.bossDefeated?.(a.defId);
  }

  /** Every live enemy dies now (debug `killAll`; bosses go straight to their defeat). */
  killAll(): void {
    for (const a of this.list) {
      if (a.dead || a.dying > 0) continue;
      if (a.boss) {
        if (a.boss.stage !== 'defeat') {
          a.hp = 0;
          a.boss.stage = 'defeat';
          a.boss.t = 0;
        }
      } else this.kill(a);
    }
  }

  /** `ActorContext.setTile`: one cell to a terrain glyph, restored after `ticks` (omit = for the level). */
  setTile(tx: number, ty: number, glyph: string, ticks?: number): void {
    const m = this.host.map;
    const t = GLYPH_TILE[glyph];
    if (t === undefined || !m.inBounds(tx, ty)) return;
    const i = m.idx(tx, ty);
    const was = m.tiles[i] as T;
    m.set(tx, ty, t);
    m.state[i] = 0;
    this.spikeDir(tx, ty);
    if (ticks !== undefined && ticks > 0) {
      const prev = this.restores.find((r) => r.i === i);
      if (prev) prev.at = this.host.tick() + ticks;
      else this.restores.push({ i, t: was, at: this.host.tick() + ticks });
    }
    this.edited.push([tx, ty]);
    this.tileVersion++;
  }

  private spikeDir(x: number, y: number): void {
    const m = this.host.map;
    if (m.get(x, y) !== T.Spike) return;
    m.spikeDir[m.idx(x, y)] = m.solid(x, y + 1) ? 0 : m.solid(x, y - 1) ? 1 : m.solid(x - 1, y) ? 2 : m.solid(x + 1, y) ? 3 : 0;
  }

  /** The framework's integration: gravity, then X and Y moves against the map (or free flight for ghosts). */
  private integrate(a: Live): void {
    const m = this.host.map;
    const b = a.body;
    if (a.x !== a.syncX || a.y !== a.syncY) {
      // The brain moved the actor directly (blink, teleport): re-seat the body.
      b.x = Math.round(a.x * SUB - b.w / 2);
      b.y = Math.round(a.y * SUB - b.h);
      b.remX = b.remY = 0;
    }
    const sign = this.inverted && a.gravity > 0 ? -1 : 1;
    if (a.gravity !== 0) a.vy = Math.max(-ACTORS.maxFall, Math.min(ACTORS.maxFall, a.vy + sign * a.gravity * ACTORS.gravity * DT));
    if (a.collides) {
      if (moveX(m, b, a.vx * DT * SUB)) a.vx = 0;
      if (moveY(m, b, a.vy * DT * SUB, a.gravity === 0)) a.vy = 0;
      a.onGround = sign > 0 ? bodyOnGround(m, b) : overlapsSolid(m, b.x, b.y - 1, b.w, b.h);
    } else {
      b.x += Math.round(a.vx * DT * SUB);
      b.y += Math.round(a.vy * DT * SUB);
      a.onGround = false;
    }
    a.x = (b.x + b.w / 2) / SUB;
    a.y = (b.y + b.h) / SUB;
    a.syncX = a.x;
    a.syncY = a.y;
  }

  tick(): void {
    const ctx = this.ctx;
    const now = this.host.tick();
    for (let i = this.restores.length - 1; i >= 0; i--) {
      const r = this.restores[i]!;
      if (now < r.at) continue;
      const m = this.host.map;
      const x = r.i % m.w;
      const y = Math.floor(r.i / m.w);
      m.tiles[r.i] = r.t;
      m.state[r.i] = 0;
      this.spikeDir(x, y);
      this.edited.push([x, y]);
      this.tileVersion++;
      this.restores.splice(i, 1);
    }
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      const a = this.list[i]!;
      if (a.dead) continue;
      a.prevX = a.x;
      a.prevY = a.y;
      if (a.flash > 0) a.flash--;
      if (a.numb > 0) a.numb--;
      this.cur = a;
      if (a.dying > 0) {
        a.vx = 0;
        if (--a.dying === 0) a.dead = true;
      } else if (a.boss) {
        if (tickBoss(a, a.boss, ctx) === 'defeated') this.defeat(a);
        a.stage = a.boss.stage;
      } else if (a.stun > 0) {
        a.stun--;
        a.vx *= 0.85;
        a.anim = 'hurt';
      } else if (!this.host.steer?.(a, ctx)) a.brain!.tick(a, ctx);
      this.cur = null;
      if (a.anim !== a.lastAnim) {
        a.lastAnim = a.anim;
        a.animTick = 0;
      } else a.animTick++;
      if (a.dead) continue;
      this.integrate(a);
      // Contact damage: the body, a little inside the hurtbox (forgiving, §1.2 rule 1).
      if (a.contactDamage > 0 && a.dying === 0 && a.numb === 0 && !(a.boss && bossInvulnerable(a.boss))) {
        const bx = pxBoxToTiles(a.x, a.y, a.facing, a.hitbox, a.box);
        const inset = 2 / TS;
        const box = { x0: bx.x0 + inset, y0: bx.y0 + inset, x1: bx.x1 - inset, y1: bx.y1 };
        this.host.attackNil(box, a.contactDamage, a.x);
      }
    }
    this.projectiles.tick();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i]!;
      if (!a.dead) continue;
      this.host.hits.remove(a.uid);
      this.list.splice(i, 1);
    }
  }

  /** The live boss (the first), or null. */
  boss(): ActorRecord | null {
    return this.list.find((a) => a.kind === 'boss' && !a.dead) ?? null;
  }

  bossBar(): BossBarState | null {
    const a = this.list.find((l) => l.boss && !l.dead);
    if (!a || !a.boss) return null;
    const def = a.boss.def;
    return {
      uid: a.uid, id: a.defId, name: def.name, hp: a.hp, max: a.maxHp, phase: a.boss.phase,
      notches: def.phases.slice(1).map((p) => p.at), bar: def.bar, stage: a.boss.stage, flash: a.boss.barFlash,
    };
  }

  /** For the state hash: every actor's position, HP, clip and stage, and every projectile. */
  hashString(): string {
    const f = (v: number): string => v.toFixed(4);
    return this.list.map((a) => `${a.uid}:${a.defId}:${f(a.x)},${f(a.y)},${f(a.vx)},${f(a.vy)}:${a.hp}:${a.anim}:${a.stage ?? ''}:${a.stun}`).join(';') +
      '|' + this.projectiles.list.map((p) => `${p.uid}:${f(p.x)},${f(p.y)}`).join(';');
  }
}
