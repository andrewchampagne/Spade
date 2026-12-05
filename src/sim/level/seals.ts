/**
 * Pip seals as hittables (DESIGN_BIBLE §5.4, §11.1): one hit from any weapon breaks a `seal` (1 gold, a chime, VFX,
 * `objective.sealsLeft--`; the exit opens at 0) and seals are pogo surfaces. The last seal is a bigger moment (choir,
 * shake, hit-stop, the exit). Nests (`nest.ts`, 3 hits) and Pip-Bearers (`objectivesBearer.ts`, the seal drops where
 * the bearer dies) break through `breakSeal` too. Positions are full-grid cells (frame included). Pure.
 */
import type { RunState, SimEvent } from '../../schema/index.ts';
import { COMBAT, GOLD } from '../tuning.ts';
import type { BuiltLevel } from './build.ts';
import type { HitRegistry } from './hits.ts';

export interface SealHost {
  readonly level: BuiltLevel;
  readonly hits: HitRegistry;
  readonly run: RunState;
  /** `LevelState.sealsStanding` (by index into `level.seals`). */
  readonly standing: boolean[];
  /** Live seal cells (full-grid top-left): bearers carry theirs, dropped seals lie where they fell. */
  readonly pos: { x: number; y: number }[];
  readonly objective: { sealsLeft: number };
  event(e: SimEvent): void;
  /** Opens the exit (idempotent). */
  openExit(): void;
  /** A seal broke (arena 'seal' triggers, the rising threat's wake). */
  broke?(index: number): void;
}

/** Gold from a pickup (seal, urn): the run's purse and stats, a coin pop at (x, y) tiles (and the coin cue). */
export function payGold(run: RunState, event: (e: SimEvent) => void, gold: number, x: number, y: number, coin = true): void {
  if (gold <= 0) return;
  run.gold += gold;
  run.stats.goldEarned += gold;
  if (coin) event({ kind: 'cue', id: 'level.coin', x, y });
  event({ kind: 'vfx', id: 'gold.pop', x, y, dir: gold });
}

/** Breaks seal `i` (any kind) at its live cell: gold, chime, VFX; the last one opens the exit. Idempotent. */
export function breakSeal(host: SealHost, i: number): void {
  const { standing, objective } = host;
  if (!standing[i]) return;
  standing[i] = false;
  objective.sealsLeft = Math.max(0, objective.sealsLeft - 1);
  const p = host.pos[i]!;
  const x = p.x + 0.5;
  const y = p.y + 0.5;
  const last = objective.sealsLeft === 0;
  host.event({ kind: 'cue', id: last ? 'level.lastseal' : 'level.seal', x, y });
  host.event({ kind: 'vfx', id: last ? 'seal.break.last' : 'seal.break', x, y });
  payGold(host.run, (e) => host.event(e), GOLD.seal, x, y - 0.5, false); // the chime is its sound
  if (last) {
    host.event({ kind: 'shake', trauma: COMBAT.lastSealTrauma });
    host.event({ kind: 'hitstop', ticks: COMBAT.lastSealHitstop });
  }
  host.broke?.(i);
  if (last) host.openExit();
}

/** Registers seal `i` as a one-hit pogo surface at its live cell; returns the uid. */
export function addSealHittable(host: SealHost, i: number): number {
  const { hits, standing } = host;
  const uid = hits.uid();
  const p = host.pos[i]!;
  // The whole cell: a generous box, so a slash or a pogo near the seal counts (§1.2 rule 1).
  const box = { x0: p.x, y0: p.y, x1: p.x + 1, y1: p.y + 1 };
  hits.add({
    uid,
    box: () => box,
    pogo: true,
    surface: true,
    alive: () => standing[i]!,
    onHit() {
      hits.remove(uid);
      breakSeal(host, i);
      return { taken: 1, killed: true };
    },
  });
  return uid;
}

/** Registers every standing `seal`; returns their uids by seal index (−1 for nests and bearers). */
export function registerSeals(host: SealHost): number[] {
  return host.level.seals.map((seal, i) => (seal.kind !== 'seal' || !host.standing[i] ? -1 : addSealHittable(host, i)));
}
