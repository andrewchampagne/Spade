/**
 * The level sim (ARCHITECTURE §4.2): `createLevelSim(level, run, reg, seed)` → `step(input)` one tick,
 * read-only `state`, `drainEvents()`, `result`. P2-T04 shipped movement, the seal count and the exit; P2-T05 Nil
 * (`nil.ts`: drop-in, hearts, hurt, hazards, death, clips) and hit-stop; combat (T06), actors (T07) and the
 * objective kit (T08) grow it. Pure; the view never writes to it.
 */
import type { Registry } from '../../content/registry.ts';
import { RngStreams, hashString, type Rng } from '../../core/rng.ts';
import type { RunState, SimEvent } from '../../schema/index.ts';
import { boxesOverlap, SUB } from '../platformer/collide.ts';
import { BASE_MODS, createPlayer, PLAYER_H, teleport, type MoveMods, type PlayerInput, type PlayerState } from '../platformer/controller.ts';
import { FRAME, type BuiltLevel } from './build.ts';
import { createNil, type NilState, type PoseClip } from './nil.ts';
import { EDGE } from '../../content/core/weapons.ts';
import type { WeaponState } from './combat.ts';
import { addDummy, tickDummies, type DummyState } from './dummy.ts';
import { HitRegistry, overlaps, playerBox, type Hittable, type TileBox } from './hits.ts';
import { Objectives, type ObjectiveState } from './objectives.ts';
import { boonTargets, createBoons, type BoonRuntime } from './abilities.ts';
import { createWhirl, type SpecialInfo, type WhirlRuntime } from './whirl.ts';
import { createGrenade, type GrenadeRuntime } from './grenade.ts';
import { createLaser, type LaserRuntime } from './laser.ts';
import { createCannon, type CannonRuntime } from './cannon.ts';
import { createTrump, type TrumpRuntime } from './trump.ts';
import { createRage, type RageRuntime } from './rage.ts';
import { BOON, hermesMods } from '../boons.ts';
import { trophySpeed } from '../trophies.ts';
import { COMBAT, TRUMP } from '../tuning.ts';
import { ActorSystem, type ActorRecord, type BossBarState } from './actors.ts';
import type { Projectile } from './projectiles.ts';
import type { CardInfo, EntityProps, PlayerView } from '../../schema/index.ts';
import { moveX, moveY } from '../platformer/collide.ts';
import { DT } from '../platformer/controller.ts';

/** The boss a court, Void or God card fights (ARCHITECTURE §4.3; unregistered ids play as the test boss), or null. */
export function bossIdFor(card: CardInfo): string | null {
  if (card.kind === 'face') return card.rank === 'J' ? 'knave' : card.rank === 'Q' ? 'matriarch' : 'sovereign';
  if (card.kind === 'void' || card.kind === 'god') return card.id.toLowerCase();
  return null;
}
import { createMechanics, type Mechanics, type MechanicsState } from './mechanics.ts';
import { createInteractions, type InteractState, type Interactions } from './interact.ts';

export type { ObjectiveState } from './objectives.ts';

export interface LevelState {
  /** Ticks since the level started (hit-stop ticks are skipped, not counted). */
  tick: number;
  player: PlayerState;
  /** Nil's level state: phase, clip and frame, flash, invulnerability, safe ground. */
  readonly nil: NilState;
  /** Nil's position (sub-units) at the start of this tick, for render interpolation. */
  readonly prev: { x: number; y: number };
  /** Live seals (index into `level.seals`) still standing. */
  readonly sealsStanding: boolean[];
  objective: ObjectiveState;
  /** Hit-stop ticks left: the sim is frozen (DESIGN_BIBLE §3.3; ARCHITECTURE §3). */
  hitstop: number;
  /** Nil's weapon: the current swing (kind, chain index, tick), the buffer, counters (P2-T06). */
  readonly weapon: WeaponState;
  /** Training dummies (P2-T06). */
  readonly dummies: readonly DummyState[];
  /** Live enemies, hazard actors and bosses (P2-T07; the view keys sprites by `uid`). */
  readonly actors: readonly ActorRecord[];
  /** Live projectiles (P2-T07). */
  readonly projectiles: readonly Projectile[];
  /** The live boss's bar (P2-T07; `store.bossBar` reads it), or null. */
  readonly boss: BossBarState | null;
  /** Bumped when `ActorContext.setTile` changes a cell; `tileEdits` lists the cells (the view refreshes them). */
  readonly tileVersion: number;
  readonly tileEdits: readonly (readonly [number, number])[];
  /** Ropes, glowblooms, gusts, tile edits, gravity (P2-T08, `mechanics.ts`). */
  readonly mechanics: MechanicsState;
  /** The weapon's special (the Edge's Whirling Blade, `whirl.ts`): the blade in flight and the cooldown. */
  readonly whirl: WhirlRuntime['state'];
  /** The Staff's special (the Stun Grenade, `grenade.ts`): the canister in flight, its burst and who is stunned. */
  readonly grenade: GrenadeRuntime['state'];
  /** The Hammer's special (the Red Laser, `laser.ts`): the charge, the beam on screen and the cooldown. */
  readonly laser: LaserRuntime['state'];
  /** The Shotgun's special (the Cannonball, `cannon.ts`): the fuse, the ball in flight, its burst and Nil's kick. */
  readonly cannon: CannonRuntime['state'];
  /** The Razor Deck's special (the Trump Card, `trump.ts`): the card held up and its stage, the card in flight, its burst. */
  readonly trump: TrumpRuntime['state'];
  /** The void bar's unleash (`rage.ts`): ticks left, the claws, the beam (the bar itself is `run.rage`). */
  readonly rage: RageRuntime['state'];
  /** Interactables on F and the focused one (P2-T08, `interact.ts`). */
  readonly interact: InteractState;
  /** Nil stands in the open exit gate: W leaves (the user, 2026-12-09; the view floats a W cap over the gate). */
  readonly atExit: boolean;
}

export interface LevelSim {
  readonly level: BuiltLevel;
  readonly state: LevelState;
  step(input: PlayerInput): void;
  drainEvents(): SimEvent[];
  readonly result: null | 'clear' | 'dead';
  /** Damage to Nil (DESIGN_BIBLE §3.3): hearts (heavy = 2), knockback away from `fromX` (full-grid tiles). */
  hurt(hearts: number, fromX: number): boolean;
  /** Plays an action clip over movement (interact, drink, casts). */
  pose(clip: PoseClip, ticks?: number): void;
  /** Debug: Nil takes no damage. */
  setGod(on: boolean): void;
  /** Debug (`clearLevel`): clears every seal (arenas open, the threat recedes), fells a standing boss, opens the exit. */
  clearSeals(): void;
  /** Debug: moves Nil (interior tiles: centre x, feet y). */
  teleport(x: number, y: number): void;
  /** A hash of the sim state (the determinism test). */
  hash(): number;
  /**
   * The hittable registry (P2-T06): P2-T07 registers actors, P2-T08 urns, walls, nests and bearers. Uids from `hits.uid()`.
   */
  readonly hits: HitRegistry;
  /**
   * An enemy attack on Nil (P2-T07's `ctx.attackBox`, projectiles, contact): if `box` (full-grid tiles) overlaps Nil's
   * hurtbox, he takes `hearts` (heavy 2) with knockback away from `fromX`. Returns true if it hurt him.
   */
  attackNil(box: TileBox, hearts: number, fromX: number): boolean;
  /** Nil's live weapon hitbox (full-grid tiles), or null (the `?hitboxes` overlay). */
  attackBox(): TileBox | null;
  /** Debug and tests: a training dummy standing on (x, feet), interior tiles. */
  spawnDummy(x: number, y: number): void;
  /**
   * P2-T07: spawns an enemy or boss by id standing on (x, feet), **interior** tiles (arena waves, nests and debug
   * use it; unregistered ids play as placeholders or the test boss). Returns the actor, or null.
   */
  spawn(id: string, x: number, y: number, props?: EntityProps): ActorRecord | null;
  /** Debug: every live enemy dies (bosses go to their defeat). */
  killAll(): void;
  /** The actor runtime (P2-T08 nests and bearers, P2-T10 targeting: `actors.list`, `hits`). */
  readonly actors: ActorSystem;
  /**
   * P2-T10: the boons in this level: Q/E/R casts and cooldowns, Achilles, and Excommunicate (`boons.excommunicate()`,
   * `boons.seal(id, ticks)`: the Void Bishop's hook). `boons.state` is what the view draws; `boons.slot(key)` the HUD.
   */
  readonly boons: BoonRuntime;
  /** The weapon's special (the Whirling Blade): its HUD slot and state (`whirl.state` is what the view draws). */
  readonly whirl: WhirlRuntime;
  /** The Staff's special (the Stun Grenade): its HUD slot and state. */
  readonly grenade: GrenadeRuntime;
  /** The Hammer's special (the Red Laser): its HUD slot and state. */
  readonly laser: LaserRuntime;
  /** The Shotgun's special (the Cannonball): its HUD slot and state. */
  readonly cannon: CannonRuntime;
  /** The Razor Deck's special (the Trump Card): its HUD slot and state. */
  readonly trump: TrumpRuntime;
  /** The void bar (X): the unleash, the claws and the beam. */
  readonly rage: RageRuntime;
  /** The HUD slot of whichever special the weapon has (`unclaimed` when it has none). */
  special(): SpecialInfo;
  /** The level's mechanics (P2-T08): gusts (`windAt`), ropes, glowblooms, gravity (`flipGravity`). */
  readonly mechanics: Mechanics;
  /** Interactables (P2-T08): the focused one's prompt and shop tooltip, for the UI. */
  readonly interactions: Interactions;
  /** `ctx.push` from outside an actor: pushes Nil (vx, vy tiles/s for `ticks`) without damage; he keeps control. */
  push(vx: number, vy: number, ticks: number): void;
  /** `ctx.flipGravity` from outside an actor: the God's Flip (DESIGN_BIBLE §15.2) for Nil and every actor. */
  flipGravity(inverted: boolean): void;
  /** P2-T08: the objective kit (arenas, nests, bearers, the threat, urns, walls); the view draws from it. */
  readonly objectives: Objectives;
}

/**
 * Movement mods from the run's boons (Hermes, Fenrir's swing speed; DESIGN_BIBLE §8.2) at their levels (the ♦
 * upgrades, `BOON_TRACKS`) and the courts' attack-speed trophies. The dash is base; the double jump is everyone's too
 * (the user, 2026-12-11: "make it so the user can double jump permanently"), at the base 85% height (Iris now bursts
 * a wind aura on it, `abilities.ts`). The validator keeps `BASE_MODS` (no double jump), so every level stays
 * reachable without it.
 */
export function moveModsFor(run: RunState): MoveMods {
  const hermes = run.boons.includes('hermes') ? hermesMods(run) : null;
  return {
    ...BASE_MODS,
    moveSpeed: hermes ? hermes.speed : 1,
    accel: hermes ? hermes.accel : 1,
    airJumps: 1,
    airJumpHeight: BASE_MODS.airJumpHeight,
    attackSpeed: (run.boons.includes('fenrir') ? BOON.fenrirSpeed : 1) * trophySpeed(run),
  };
}

export function createLevelSim(level: BuiltLevel, run: RunState, reg: Registry, seed: number): LevelSim {
  const streams = new RngStreams(seed);
  const _rng: Rng = streams.get(`level:${level.card.id}`);
  void _rng;
  const events: SimEvent[] = [];
  const mods = moveModsFor(run);
  const player = createPlayer(level.dropIn.x, level.dropIn.y);
  const sealsStanding = level.seals.map(() => true);
  const prev = { x: player.x, y: player.y };
  let result: LevelSim['result'] = null;
  let atExit = false;
  let tick = 0;
  /** Ticks Chronos has stopped time so far: the actors' clock is `tick - frozen`, so their timers do not run out in it. */
  let frozen = 0;
  let hitstop = 0;
  const hits = new HitRegistry();
  const dummies: DummyState[] = [];
  const pushEvent = (e: SimEvent): void => {
    if (e.kind === 'hitstop') hitstop = Math.max(hitstop, e.ticks);
    events.push(e);
  };

  // ARCHITECTURE §4.3: a weapon id nobody registered plays as the Edge (the view tints it by its suit).
  const weaponDef = reg.weapon(run.weapon) ?? reg.weapon('edge') ?? EDGE;
  const mech = createMechanics({ level, reg, hits, player, mods, event: pushEvent });

  const nil = createNil({
    ropes: mech.state.ropes,
    windAt: (x, y) => mech.windAt(x, y),
    map: level.map,
    run,
    player,
    mods,
    hits,
    weapon: weaponDef,
    rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    snapPrev() {
      prev.x = player.x;
      prev.y = player.y;
    },
    died() {
      result = 'dead';
    },
    // Poseidon's bubble takes a hit that would cost hearts (`boons` is built below; the bubble is asked only in play).
    absorb: () => boons.absorb(),
    // The double jump is everyone's; the Boon of Iris bursts its wind aura on it.
    airJumped: () => boons.airJump(),
    // A hit that cost hearts fills the void bar.
    wounded: () => rage.wounded(),
  });

  const state: LevelState = {
    get tick() {
      return tick;
    },
    get atExit() {
      return atExit;
    },
    player,
    nil: nil.state,
    prev,
    sealsStanding,
    get objective() {
      return objectives.objective;
    },
    get hitstop() {
      return hitstop;
    },
    weapon: nil.weapon.state,
    dummies,
    get actors() {
      return actors.list;
    },
    get projectiles() {
      return actors.projectiles.list;
    },
    get boss() {
      return actors.bossBar();
    },
    get tileVersion() {
      return actors.tileVersion;
    },
    get tileEdits() {
      return actors.edited;
    },
    mechanics: mech.state,
    get whirl() {
      return whirl.state;
    },
    get grenade() {
      return grenade.state;
    },
    get laser() {
      return laser.state;
    },
    get cannon() {
      return cannon.state;
    },
    get trump() {
      return trump.state;
    },
    get rage() {
      return rage.state;
    },
    get interact() {
      return interactions.state;
    },
  };

  const openExit = (force = false): void => {
    // A live boss keeps the exit sealed until it falls (§14.1); the debug clear forces it.
    if (state.objective.exitOpen || (!force && actors.boss())) return;
    state.objective.exitOpen = true;
    events.push({ kind: 'cue', id: 'level.exit-open' });
  };
  const interactions = createInteractions({ level, run, player, streams, event: pushEvent, pose: (c) => nil.pose(c) });
  for (const e of level.entities) if (e.id === 'dummy' && e.from !== 'wave') addDummy(hits, dummies, e.x + 0.5, e.y + 1);
  const hurtbox: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const attackNil = (box: TileBox, hearts: number, fromX: number): boolean => {
    if (nil.state.phase !== 'play' || !overlaps(box, playerBox(player, hurtbox))) return false;
    return nil.hurt(hearts, fromX);
  };

  // P2-T07: actors. Pushes on Nil (wind, shoves, the roar) add velocity for a few ticks; he keeps control.
  const pushes: { vx: number; vy: number; ticks: number }[] = [];
  const view: { -readonly [K in keyof PlayerView]: PlayerView[K] } = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, invulnerable: false };
  const actors = new ActorSystem({
    map: level.map, reg, run, hits, rng: streams.get(`actors:${level.card.id}`),
    tick: () => tick - frozen,
    player() {
      view.x = (player.x + player.w / 2) / SUB;
      view.y = (player.y + player.h) / SUB;
      view.vx = player.vx;
      view.vy = player.vy;
      view.onGround = player.grounded;
      view.facing = player.facing;
      view.invulnerable = nil.state.invulnerable;
      return view;
    },
    event: pushEvent,
    attackNil,
    pushNil: (vx, vy, ticks) => void pushes.push({ vx, vy, ticks }),
    // P2-T08: gusts blow actors too; an actor's `ctx.flipGravity` (the God) flips Nil.
    windAt: (x, y) => mech.windAt(x, y),
    flipNil: (inv) => mech.flipGravity(inv),
    bossDefeated() {
      if (state.objective.sealsLeft === 0) openExit();
    },
    killed: (a) => objectives.killed(a),
    steer: (a, ctx) => objectives.steer(a, ctx),
    // Damage dealt to an enemy or boss fills the void bar.
    dealt: (_a, taken) => rage.dealt(taken),
  });
  // Placed enemies, hazard actors and bosses (any legend letter or `entities` row whose id is an enemy or boss).
  const placed = new Map<number, ActorRecord>();
  level.entities.forEach((e, i) => {
    if (e.from === 'wave') return;
    const kind = reg.entityInfo(e.id, e.props).kind;
    const a = kind === 'enemy' || kind === 'boss' ? actors.spawn(e.id, e.x + 0.5, e.y + 1, e.props) : null;
    if (a) placed.set(i, a);
  });
  // P2-T08: the objective kit (seals, arenas, bearers, nests, the threat, urns, walls).
  const objectives: Objectives = new Objectives({
    level, run, hits, actors, standing: sealsStanding, player, loot: streams.get(`loot:${level.card.id}`), placed,
    event: pushEvent, openExit: () => openExit(),
    nilInPlay: () => nil.state.phase === 'play',
    safeFeet: () => (nil.state.safeY + PLAYER_H) / SUB,
    hazardNil: () => nil.hazard(),
  });
  // Courts, the Void and the God fight their boss: placed by the level, else spawned on the arena floor (the hook).
  const bossId = bossIdFor(level.card);
  if (bossId && !actors.boss()) {
    const bx = Math.floor(FRAME + level.iw * 0.68);
    let by = FRAME + Math.floor(level.ih / 2);
    while (by < level.h - 1 && !level.map.solid(bx, by)) by++;
    actors.spawn(bossId, bx + 0.5, by);
  }
  if (actors.boss()) state.objective.exitOpen = false;

  // P2-T10: the boons (abilities.ts). Shares the combat stream with the weapon (crit rolls).
  const targetBuf: Hittable[] = [];
  const boons = createBoons({
    run, player, mods, hits, card: level.card, rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    canAct: () => nil.state.phase === 'play' && player.knock === 0,
    pose: (clip, ticks) => nil.pose(clip, ticks),
    invuln(ticks) {
      nil.state.invuln = Math.max(nil.state.invuln, ticks);
      nil.state.invulnerable = true;
    },
    targets: () => boonTargets(actors.list, dummies, hits, targetBuf),
    solid: (tx, ty) => level.map.solid(tx, ty),
    baseMods: () => moveModsFor(run),
    lunge(dir, ticks, distance) {
      player.dashDir = dir;
      player.facing = dir;
      player.dashTicks = ticks;
      player.dashV = distance / (ticks * DT);
      player.jumping = false;
    },
    mapH: () => level.map.h,
    clearShots: () => actors.projectiles.clearHostile(),
    cancelSwing: () => nil.weapon.cancel(true),
    empower: (ticks, mult) => nil.weapon.empower(ticks, mult),
  });

  /** P2-T16.2: Nil's live swing cuts light hostile shots (`Projectiles.cut`), with a hit's spark, cue and beat. */
  const cutShots = (): void => {
    const box = nil.weapon.activeBox();
    if (!box) return;
    const cut = actors.projectiles.cut(box);
    if (cut.length === 0) return;
    const sw = nil.weapon.state.swing;
    for (const c of cut) {
      pushEvent({ kind: 'cue', id: `weapon.${nil.weapon.def.id}.hit`, x: c.x, y: c.y });
      pushEvent({ kind: 'vfx', id: `hit.spark.${sw?.kind ?? 'side'}`, x: c.x, y: c.y, dir: player.facing });
    }
    pushEvent({ kind: 'hitstop', ticks: COMBAT.cutHitstop });
    pushEvent({ kind: 'shake', trauma: COMBAT.hitTrauma });
  };

  // The weapon's special (whirl.ts): a spinning blade thrown ahead that bursts on impact and swoops home.
  const whirl = createWhirl({
    run, player, hits, def: weaponDef, rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    canAct: () => nil.state.phase === 'play' && player.knock === 0,
    pose: (ticks) => nil.pose('castE', ticks),
    cancelSwing: () => nil.weapon.cancel(true),
    cut: (box) => actors.projectiles.cut(box),
    solid: (tx, ty) => level.map.solid(tx, ty),
  });

  // The Staff's special (grenade.ts): a lobbed canister that stuns every enemy near its burst.
  const grenade = createGrenade({
    run, player, hits, def: weaponDef,
    tick: () => tick,
    event: pushEvent,
    canAct: () => nil.state.phase === 'play' && player.knock === 0,
    pose: (ticks) => nil.pose('castE', ticks),
    cancelSwing: () => nil.weapon.cancel(true),
    solid: (tx, ty) => level.map.solid(tx, ty),
  });

  // The Hammer's special (laser.ts): a red beam from the raised hammer's head, through everything on its line.
  const laser = createLaser({
    run, player, hits, def: weaponDef, rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    canAct: () => nil.state.phase === 'play' && player.knock === 0,
    pose: (ticks) => nil.pose('castQ', ticks),
    cancelSwing: () => nil.weapon.cancel(true),
    cut: (box) => actors.projectiles.cut(box),
    solid: (tx, ty) => level.map.solid(tx, ty),
  });

  // The Shotgun's special (cannon.ts): a hot iron ball that plows through enemies, knocks them flying and bursts on stone.
  const cannon = createCannon({
    run, player, hits, def: weaponDef, rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    canAct: () => nil.state.phase === 'play' && player.knock === 0,
    pose: (ticks) => nil.pose('castE', ticks),
    cancelSwing: () => nil.weapon.cancel(true),
    cut: (box) => actors.projectiles.cut(box),
    solid: (tx, ty) => level.map.solid(tx, ty),
    push: (dx) => moveX(level.map, player, dx * SUB),
  });

  // The Razor Deck's special (trump.ts): a card held over his head swells through three stages, then flies.
  const trump = createTrump({
    run, player, hits, def: weaponDef, rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    canAct: () => nil.state.phase === 'play' && player.knock === 0,
    pose: (ticks, lift) => (lift ? nil.pose('castR', ticks, TRUMP.raise) : nil.pose('castQ', ticks)),
    cancelSwing: () => nil.weapon.cancel(true),
    cut: (box) => actors.projectiles.cut(box),
    solid: (tx, ty) => level.map.solid(tx, ty),
  });

  // The void bar (rage.ts): X unleashes a full bar; the claws and the beam take the attack and special keys.
  const rage = createRage({
    run, player, mods, hits, rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    canAct: () => nil.state.phase === 'play' && player.knock === 0,
    invuln(ticks) {
      nil.state.invuln = Math.max(nil.state.invuln, ticks);
      nil.state.invulnerable = true;
    },
    pose: (clip, ticks, rise) => nil.pose(clip, ticks, rise),
    cancelSwing: () => nil.weapon.cancel(true),
    cut: (box) => actors.projectiles.cut(box),
  });

  // Presses that land during hit-stop are delivered on the first tick after it (forgiving inputs, BIBLE §1.2).
  const held = { jump: false, attack: false, dash: false, up: false };

  return {
    level,
    state,
    get result() {
      return result;
    },
    step(input) {
      if (result) return;
      if (hitstop > 0) {
        hitstop--;
        held.jump ||= input.jumpPressed;
        held.attack ||= input.attackPressed;
        held.dash ||= input.dashPressed;
        held.up ||= input.upPressed ?? false;
        boons.hold(input);
        whirl.hold(input);
        grenade.hold(input);
        laser.hold(input);
        cannon.hold(input);
        trump.hold(input);
        rage.hold(input);
        // Frozen means frozen: no interpolation wobble between the last two ticks while stopped.
        prev.x = player.x;
        prev.y = player.y;
        return;
      }
      const inp: PlayerInput = held.jump || held.attack || held.dash || held.up
        ? {
            ...input, jumpPressed: input.jumpPressed || held.jump, attackPressed: input.attackPressed || held.attack, dashPressed: input.dashPressed || held.dash,
            upPressed: (input.upPressed ?? false) || held.up,
          }
        : input;
      held.jump = held.attack = held.dash = held.up = false;
      prev.x = player.x;
      prev.y = player.y;
      boons.step(inp); // casts first, so the cast clip shows on the press tick
      // The void bar: X unleashes it; while it burns, the claws and the beam take the attack and special keys.
      const rInp = rage.step(inp);
      // Chaos's channel roots Nil (no walking, no attacking; a jump or dash still breaks it), and so does the void
      // beam's gathering; Chronos's stopped time takes his weapon and its special (he is untouchable instead,
      // `boons.step` gave him the i-frames).
      const stopped = boons.state.chronos !== null;
      const rooted = boons.rooted() || rage.rooted();
      let nilInp: PlayerInput = stopped || rooted
        ? { ...rInp, attackPressed: false, attackHeld: false, special: false, specialHeld: false, ...(rooted ? { left: false, right: false } : {}) }
        : rInp;
      whirl.step(nilInp);
      grenade.step(nilInp);
      laser.step(nilInp);
      cannon.step(nilInp);
      trump.step(nilInp);
      // The Trump Card held up: no attacking, and he walks at `TRUMP.slow` of his pace.
      const lifting = trump.charging();
      if (lifting) nilInp = { ...nilInp, attackPressed: false, attackHeld: false };
      const pace = mods.moveSpeed;
      if (lifting) mods.moveSpeed = pace * TRUMP.slow;
      nil.step(nilInp);
      mods.moveSpeed = pace;
      cutShots();
      tickDummies(dummies);
      interactions.step(inp.interactPressed ?? false, nil.state.phase === 'play');
      mech.step(tick, nil.state.phase === 'play');
      if (stopped) {
        // Time is stopped: enemies, bosses, the arenas, nests and the threat hold still (no interpolation wobble either).
        frozen++;
        for (const a of actors.list) {
          a.prevX = a.x;
          a.prevY = a.y;
        }
      } else {
        actors.tick();
        objectives.tick();
      }
      for (let i = pushes.length - 1; i >= 0; i--) {
        const p = pushes[i]!;
        if (nil.state.phase === 'play') {
          moveX(level.map, player, p.vx * DT * SUB);
          moveY(level.map, player, p.vy * DT * SUB, false, 0, 0, player.grav);
        }
        if (--p.ticks <= 0) pushes.splice(i, 1);
      }
      level.map.tick(mech.occupied);
      const e = level.exit;
      const x0 = player.x / SUB;
      const y0 = player.y / SUB;
      // The exit gate (the user, 2026-12-09): standing in it is not enough any more; W (up) pressed inside it leaves.
      atExit = !result && nil.state.phase === 'play' && state.objective.exitOpen && boxesOverlap(x0, y0, x0 + player.w / SUB, y0 + player.h / SUB, e.x, e.y, e.x + e.w, e.y + e.h);
      if (atExit && inp.upPressed) {
        result = 'clear';
        atExit = false;
        events.push({ kind: 'cue', id: 'level.clear' });
      }
      tick++;
    },
    drainEvents() {
      return events.splice(0, events.length);
    },
    hurt: (hearts, fromX) => nil.hurt(hearts, fromX),
    pose: (clip, ticks) => nil.pose(clip, ticks),
    setGod(on) {
      nil.state.god = on;
    },
    clearSeals() {
      objectives.clearAll();
      // Debug `clearLevel`: a standing boss falls too (its defeat beat plays) and the exit opens now.
      if (actors.boss()) actors.killAll();
      openExit(true);
    },
    teleport(x, y) {
      teleport(player, x + FRAME, y + FRAME);
      prev.x = player.x;
      prev.y = player.y;
    },
    hash() {
      const n = nil.state;
      return hashString(
        `${tick}|${player.x}|${player.y}|${player.vx.toFixed(6)}|${player.vy.toFixed(6)}|${state.objective.sealsLeft}|${result}|` +
          `${run.hearts}|${n.phase}|${n.clip}|${n.frame}|${n.safeX},${n.safeY}|${hitstop}|` +
          `${nil.weapon.state.swings},${nil.weapon.state.hitsLanded},${nil.weapon.state.chain}|${dummies.map((d) => d.total).join(',')}|` +
          `${run.gold}|${actors.hashString()}|${objectives.hashString()}|${boons.hashString()}|${whirl.hashString()}|${grenade.hashString()}|${laser.hashString()}|${cannon.hashString()}|${trump.hashString()}|${rage.hashString()}|${nil.weapon.state.shots.length}|` +
          `${player.grav},${player.vine},${player.rope},${player.ladder},${player.windVx.toFixed(4)}|${mech.state.ropes.map((r) => r.theta.toFixed(4)).join(',')}`,
      );
    },
    hits,
    attackNil,
    attackBox: () => nil.weapon.activeBox(),
    spawnDummy(x, y) {
      addDummy(hits, dummies, x + FRAME, y + FRAME);
    },
    spawn: (id, x, y, props) => {
      const a = actors.spawn(id, x + FRAME, y + FRAME, props ?? {});
      if (a?.kind === 'boss') state.objective.exitOpen = false;
      return a;
    },
    killAll: () => actors.killAll(),
    actors,
    boons,
    whirl,
    grenade,
    laser,
    cannon,
    trump,
    rage,
    special: () => {
      for (const r of [grenade, laser, cannon, trump]) if (r.slot().state !== 'unclaimed') return r.slot();
      return whirl.slot();
    },
    mechanics: mech,
    interactions,
    push(vx, vy, ticks) {
      pushes.push({ vx, vy, ticks });
    },
    flipGravity(inverted) {
      mech.flipGravity(inverted);
      actors.inverted = inverted;
    },
    objectives,
  };
}
