/**
 * Nests (DESIGN_BIBLE §6.1–§6.2; every seal of rank 9): a pulsing seal-pod. While Nil is within 10 tiles and fewer
 * than 2 of its hatchlings live, it hatches the suit's Crawler (no gold or threat, half HP: the `hatchling` prop)
 * every 4 s, wobbling for the last 0.6 s first. 3 hits break it (a seal break: gold, chime, the exit at the last).
 * The timer holds at zero while the cap is full, so a hatch always follows a full cadence. Full-grid tiles. Pure.
 */
import { ENEMY_ROSTER } from '../../content/roster.ts';
import type { EntityProps, SimEvent, Suit } from '../../schema/index.ts';
import { OBJECTIVES } from '../tuning.ts';
import type { ActorRecord } from './actors.ts';
import type { HitRegistry } from './hits.ts';

export interface NestRun {
  /** Index into `level.seals`. */
  readonly seal: number;
  /** The pod's cell (it sits on the floor at y + 1). */
  readonly x: number;
  readonly y: number;
  readonly uid: number;
  /** Hits taken (3 break it). */
  hits: number;
  /** Ticks toward the next hatch. */
  timer: number;
  /** Hatchling uids (live or dead). */
  readonly kids: number[];
  /** White-flash ticks after a hit (the view). */
  flash: number;
}

export interface NestHost {
  readonly hits: HitRegistry;
  readonly standing: boolean[];
  /** Nil's centre x / feet y, full-grid tiles. */
  player(): { x: number; y: number };
  event(e: SimEvent): void;
  spawn(id: string, x: number, y: number, props: EntityProps): ActorRecord | null;
  actors(): readonly ActorRecord[];
  /** Breaks the seal (gold, chime, the exit). */
  breakSeal(i: number): void;
}

/** The suit's Crawler id (§13: glowmite, inkling, squire, cragling); suitless cards borrow the ♣ one. */
export function crawlerFor(suit: Suit | null): string {
  return ENEMY_ROSTER.find((r) => r.suit === (suit ?? 'C') && r.role === 'crawler')?.id ?? 'glowmite';
}

export class Nests {
  readonly list: NestRun[] = [];

  constructor(private readonly host: NestHost, seals: readonly { kind: string; x: number; y: number }[], private readonly crawler: string) {
    seals.forEach((s, i) => {
      if (s.kind !== 'nest') return;
      const uid = host.hits.uid();
      const n: NestRun = { seal: i, x: s.x, y: s.y, uid, hits: 0, timer: 0, kids: [], flash: 0 };
      // The pod fills its cell; generous like a seal (§1.2 rule 1).
      const box = { x0: s.x, y0: s.y, x1: s.x + 1, y1: s.y + 1 };
      host.hits.add({
        uid,
        box: () => box,
        pogo: true,
        surface: true,
        alive: () => host.standing[i]!,
        onHit: () => {
          n.hits++;
          n.flash = 10;
          if (n.hits < OBJECTIVES.nestHits) {
            host.event({ kind: 'cue', id: 'level.nest.hit', x: s.x + 0.5, y: s.y + 0.5 });
            return { taken: 1, killed: false };
          }
          host.hits.remove(uid);
          host.breakSeal(i);
          return { taken: 1, killed: true };
        },
      });
      this.list.push(n);
    });
  }

  /** Live hatchlings of a nest. */
  liveKids(n: NestRun): number {
    const actors = this.host.actors();
    return n.kids.filter((uid) => actors.some((a) => a.uid === uid && !a.dead && a.dying === 0)).length;
  }

  /** True during the 0.6 s before a hatch (the view wobbles the pod). */
  wobbling(n: NestRun): boolean {
    return n.timer >= OBJECTIVES.nestCadence - OBJECTIVES.nestWobble;
  }

  tick(): void {
    const { host } = this;
    const p = host.player();
    for (const n of this.list) {
      if (n.flash > 0) n.flash--;
      if (!host.standing[n.seal]) continue;
      if (this.liveKids(n) >= OBJECTIVES.nestCap) {
        n.timer = 0;
        continue;
      }
      const dx = p.x - (n.x + 0.5);
      const dy = p.y - (n.y + 1);
      if (dx * dx + dy * dy > OBJECTIVES.nestRange * OBJECTIVES.nestRange) continue;
      n.timer++;
      if (n.timer === OBJECTIVES.nestCadence - OBJECTIVES.nestWobble) host.event({ kind: 'cue', id: 'level.nest.wobble', x: n.x + 0.5, y: n.y + 0.5 });
      if (n.timer < OBJECTIVES.nestCadence) continue;
      n.timer = 0;
      const dir = dx >= 0 ? 1 : -1;
      const kid = host.spawn(this.crawler, n.x + 0.5, n.y + 1, { hatchling: true, facing: dir });
      if (!kid) continue;
      n.kids.push(kid.uid);
      kid.vy = -OBJECTIVES.hatchPop;
      host.event({ kind: 'cue', id: 'level.nest.hatch', x: n.x + 0.5, y: n.y + 0.5 });
      host.event({ kind: 'vfx', id: 'nest.hatch', x: n.x + 0.5, y: n.y + 0.5 });
    }
  }

  /** Debug `clearLevel`: the pods stop (their seals are broken by the caller). */
  clearAll(): void {
    for (const n of this.list) this.host.hits.remove(n.uid);
  }

  hashString(): string {
    return this.list.map((n) => `${n.hits}:${n.timer}:${n.kids.join('.')}`).join(',');
  }
}
