/**
 * The objective kit (DESIGN_BIBLE §5.4, §6; ARCHITECTURE §4.2–§4.3), built once in Phase 2: pip seals (`seals.ts`),
 * arena locks and waves (`arena.ts`), Pip-Bearers (`objectivesBearer.ts`), nests (`nest.ts`), the rank-7 rising
 * threat (`threat.ts`), urns and breakable walls (`breakables.ts`). The level sim creates one `Objectives` after
 * its actors, ticks it after them, and routes `ActorHost.killed` and `steer` here. `objective` is the HUD's view:
 * seals left, the exit, live seal cells (the arrow), the locked arena's wave. Full-grid tiles. Pure.
 */
import type { Rng } from '../../core/rng.ts';
import type { ActorContext, RunState, SimEvent } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerState } from '../platformer/controller.ts';
import type { ActorRecord, ActorSystem } from './actors.ts';
import { Arenas } from './arena.ts';
import { Breakables } from './breakables.ts';
import { FRAME, type BuiltLevel } from './build.ts';
import type { HitRegistry } from './hits.ts';
import { crawlerFor, Nests } from './nest.ts';
import { dropCell, fleeTick, type BearerRun } from './objectivesBearer.ts';
import { addSealHittable, breakSeal, registerSeals, type SealHost } from './seals.ts';
import { pursuitFor, Threat, type ThreatState } from './threat.ts';

export interface ObjectiveState {
  /** Seals still standing (bearers and nests included). */
  sealsLeft: number;
  /** True once every seal is broken (or the level has none) and no boss stands. */
  exitOpen: boolean;
  /** Live seal cells by seal index (full-grid top-left): bearers carry theirs, dropped seals lie where they fell. */
  readonly sealPos: { x: number; y: number }[];
  /** The locked arena's wave (1-based) of its count, or null when none is locked (the HUD chip). */
  arena: { readonly id: string; readonly wave: number; readonly waves: number } | null;
  /** The rank-7 front, or null when the level has none. */
  readonly threat: ThreatState | null;
}

export interface ObjectiveHost {
  readonly level: BuiltLevel;
  readonly run: RunState;
  readonly hits: HitRegistry;
  readonly actors: ActorSystem;
  /** `LevelState.sealsStanding`. */
  readonly standing: boolean[];
  readonly player: PlayerState;
  /** The `loot:<card>` stream (urn gold). */
  readonly loot: Rng;
  /** Placed actors by entity index (bearers find their carrier here). */
  readonly placed: ReadonlyMap<number, ActorRecord>;
  event(e: SimEvent): void;
  openExit(): void;
  /** Nil is in play (not dropping in, respawning or dead). */
  nilInPlay(): boolean;
  /** Feet y of Nil's last safe ground (full-grid tiles). */
  safeFeet(): number;
  /** A hazard touch on Nil (the pursuit front). */
  hazardNil(): void;
}

export class Objectives {
  readonly objective: ObjectiveState;
  readonly arenas: Arenas;
  readonly nests: Nests;
  readonly breakables: Breakables;
  readonly threat: Threat | null;
  readonly bearers: BearerRun[] = [];
  /** Seal hittable uids by seal index (−1 for nests and carried seals). */
  private readonly sealUids: number[];
  private readonly sealHost: SealHost;

  constructor(private readonly host: ObjectiveHost) {
    const { level, standing, actors } = host;
    const sealPos = level.seals.map((s) => ({ x: s.x, y: s.y }));
    const def = pursuitFor(level);
    this.threat = def ? new Threat(level, def, {
      nil: () => {
        const p = host.player;
        return { top: p.y / SUB, feet: (p.y + p.h) / SUB, inPlay: host.nilInPlay() };
      },
      safeFeet: () => host.safeFeet(),
      standingSeals: () => sealPos.filter((_, i) => standing[i]),
      hazard: () => host.hazardNil(),
      event: (e) => host.event(e),
    }) : null;
    this.objective = {
      sealsLeft: standing.filter(Boolean).length,
      exitOpen: standing.every((s) => !s),
      sealPos, arena: null, threat: this.threat?.state ?? null,
    };
    this.sealHost = {
      level, hits: host.hits, run: host.run, standing, pos: sealPos, objective: this.objective,
      event: (e) => host.event(e),
      openExit: () => host.openExit(),
      broke: (i) => this.broke(i),
    };
    this.sealUids = registerSeals(this.sealHost);
    const actorList = (): readonly ActorRecord[] => actors.list;
    const spawn = (id: string, x: number, y: number, props: Parameters<ActorSystem['spawn']>[3]): ActorRecord | null => actors.spawn(id, x, y, props);
    this.arenas = new Arenas({ level, map: level.map, player: host.player, event: (e) => host.event(e), spawn, actors: actorList });
    this.nests = new Nests({
      hits: host.hits, standing, event: (e) => host.event(e), spawn, actors: actorList,
      player: () => ({ x: (host.player.x + host.player.w / 2) / SUB, y: (host.player.y + host.player.h) / SUB }),
      breakSeal: (i) => breakSeal(this.sealHost, i),
    }, level.seals, crawlerFor(level.card.suit));
    this.breakables = new Breakables({ level, map: level.map, hits: host.hits, run: host.run, rng: host.loot, event: (e) => host.event(e) });
    level.seals.forEach((s, i) => {
      if (s.kind !== 'bearer') return;
      const a = host.placed.get(s.entity);
      if (a) this.bearers.push({ seal: i, uid: a.uid, carrying: true, unseen: 0, scared: false, cowering: false });
    });
  }

  /** Any seal broke: arenas on it lock, the first wakes the threat, the last sends it back. */
  private broke(i: number): void {
    const s = this.host.level.seals[i]!;
    this.arenas.sealBroke(s.x, s.y);
    if (this.objective.sealsLeft === 0) this.threat?.recede();
    else this.threat?.wake();
  }

  /** `ActorHost.steer`: a carrier flees instead of running its brain. Returns true when it drove the actor. */
  steer(a: ActorRecord, ctx: ActorContext): boolean {
    const b = this.bearers.find((x) => x.uid === a.uid && x.carrying);
    if (!b) return false;
    fleeTick(a, ctx, b);
    return true;
  }

  /** `ActorHost.killed`: a carrier drops its seal on the floor below where it fell. */
  killed(a: ActorRecord): void {
    const b = this.bearers.find((x) => x.uid === a.uid && x.carrying);
    if (!b) return;
    b.carrying = false;
    const cell = dropCell(this.host.level.map, a.x, a.y);
    const p = this.objective.sealPos[b.seal]!;
    p.x = cell.x;
    p.y = cell.y;
    this.sealUids[b.seal] = addSealHittable(this.sealHost, b.seal);
    this.host.event({ kind: 'vfx', id: 'seal.drop', x: cell.x + 0.5, y: cell.y + 0.5 });
    this.host.event({ kind: 'cue', id: 'level.seal.drop', x: cell.x + 0.5, y: cell.y + 0.5 });
  }

  tick(): void {
    // Carried seals ride on their bearer's back (the HUD arrow follows them).
    for (const b of this.bearers) {
      if (!b.carrying) continue;
      const a = this.host.actors.list.find((x) => x.uid === b.uid);
      if (!a) continue;
      const p = this.objective.sealPos[b.seal]!;
      p.x = a.x - 0.5;
      p.y = a.y - a.hitbox.h / 16 - 0.5;
    }
    this.arenas.tick();
    const locked = this.arenas.locked();
    const cur = this.objective.arena;
    if (!locked) this.objective.arena = null;
    else if (!cur || cur.id !== locked.def.id || cur.wave !== locked.wave + 1)
      this.objective.arena = { id: locked.def.id, wave: locked.wave + 1, waves: locked.def.waves.length };
    this.nests.tick();
    this.threat?.tick(locked !== null);
  }

  /** Debug and scripted play: seal `i` breaks as a hit would (a carrier lets go of it first). */
  breakSeal(i: number): void {
    if (!this.host.standing[i]) return;
    const b = this.bearers.find((x) => x.seal === i);
    if (b) b.carrying = false;
    const uid = this.sealUids[i] ?? -1;
    if (uid >= 0) this.host.hits.remove(uid);
    const n = this.nests.list.find((x) => x.seal === i);
    if (n) this.host.hits.remove(n.uid);
    breakSeal(this.sealHost, i);
  }

  /** A plain snapshot for the console and e2e (`__SPADE__.objectives()`), interior tiles. */
  snapshot(): unknown {
    const ix = (v: number): number => v - FRAME;
    return {
      seals: this.host.level.seals.map((s, i) => ({
        kind: s.kind, x: ix(this.objective.sealPos[i]!.x), y: ix(this.objective.sealPos[i]!.y), standing: this.host.standing[i],
      })),
      arena: this.objective.arena,
      threat: this.threat ? { ...this.threat.state, front: ix(this.threat.state.front) } : null,
      urns: this.breakables.urns.map((u) => ({ x: ix(u.x), y: ix(u.y), broken: u.broken })),
      walls: this.breakables.walls.map((w) => ({ x: ix(w.cells[0]![0]), y: ix(w.cells[0]![1]), hits: w.hits, broken: w.broken })),
    };
  }

  /** Debug `clearLevel`: every seal goes (no gold), arenas open, bearers and nests stop, the threat recedes. */
  clearAll(): void {
    const { standing, hits } = this.host;
    for (const uid of this.sealUids) if (uid >= 0) hits.remove(uid);
    for (const b of this.bearers) b.carrying = false;
    this.nests.clearAll();
    standing.fill(false);
    this.objective.sealsLeft = 0;
    this.arenas.clearAll();
    this.objective.arena = null;
    this.threat?.recede();
  }

  hashString(): string {
    const pos = this.objective.sealPos.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(';');
    return `${this.arenas.hashString()}|${this.nests.hashString()}|${this.breakables.hashString()}|${this.threat?.hashString() ?? ''}|${pos}`;
  }
}
