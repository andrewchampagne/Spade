/**
 * Pip seals as hittables (DESIGN_BIBLE §5.4, P2-T06's part): one hit from any weapon breaks a `seal` (cue, VFX,
 * `objective.sealsLeft--`; the exit opens at 0) and seals are pogo surfaces. The last seal is a bigger moment. P2-T08
 * owns the rest of the objective kit here: gold on break, the seal arrow, nests and bearers (their seals count in
 * `sealsLeft` but are not hittable here). Pure.
 */
import type { SimEvent } from '../../schema/index.ts';
import { COMBAT } from '../tuning.ts';
import type { BuiltLevel } from './build.ts';
import type { HitRegistry } from './hits.ts';

export interface SealHost {
  readonly level: BuiltLevel;
  readonly hits: HitRegistry;
  /** `LevelState.sealsStanding` (by index into `level.seals`). */
  readonly standing: boolean[];
  readonly objective: { sealsLeft: number };
  event(e: SimEvent): void;
  /** Opens the exit (idempotent). */
  openExit(): void;
}

/** Registers every standing `seal`; returns their uids by seal index (−1 for nests and bearers). */
export function registerSeals(host: SealHost): number[] {
  const { level, hits, standing, objective } = host;
  return level.seals.map((seal, i) => {
    if (seal.kind !== 'seal' || !standing[i]) return -1;
    const uid = hits.uid();
    // The whole cell: a generous box, so a slash or a pogo near the seal counts (§1.2 rule 1).
    const box = { x0: seal.x, y0: seal.y, x1: seal.x + 1, y1: seal.y + 1 };
    hits.add({
      uid,
      box: () => box,
      pogo: true,
      surface: true,
      alive: () => standing[i]!,
      onHit() {
        standing[i] = false;
        objective.sealsLeft = Math.max(0, objective.sealsLeft - 1);
        hits.remove(uid);
        const x = seal.x + 0.5;
        const y = seal.y + 0.5;
        const last = objective.sealsLeft === 0;
        host.event({ kind: 'cue', id: last ? 'level.lastseal' : 'level.seal', x, y });
        host.event({ kind: 'vfx', id: last ? 'seal.break.last' : 'seal.break', x, y });
        if (last) {
          host.event({ kind: 'shake', trauma: COMBAT.lastSealTrauma });
          host.event({ kind: 'hitstop', ticks: COMBAT.lastSealHitstop });
          host.openExit();
        }
        return { taken: 1, killed: true };
      },
    });
    return uid;
  });
}
