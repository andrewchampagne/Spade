/**
 * The courts' trophies (the user, 2026-12-11: "after every face card wins you can permanently upgrade your attack speed
 * (by 10 percent) your damage (by 10 percent each time), special damage, or special cooldown"). A face card's exit
 * offers all four (`rollTrophy`, rewards.ts); each pick stacks on the last for the rest of the run. The numbers are
 * `TROPHY` (tuning.ts); the readers are `moveModsFor` (attack speed), `damageMods` (damage) and every weapon special
 * (`specialDamage`, `specialCooldown`). Pure.
 */
import type { RunState } from '../schema/index.ts';
import { TROPHY } from './tuning.ts';

export type TrophyId = 'attackSpeed' | 'damage' | 'specialDamage' | 'specialCooldown';

/** The order the reward shows them. */
export const TROPHY_IDS: readonly TrophyId[] = ['attackSpeed', 'damage', 'specialDamage', 'specialCooldown'];

type TrophyRun = Pick<RunState, 'trophies'>;

/** Picks of `id` so far. */
export const trophyCount = (run: TrophyRun, id: TrophyId): number => Math.max(0, run.trophies?.[id] ?? 0);

/** Swing speed from the trophies (×; Fenrir multiplies on top). */
export const trophySpeed = (run: TrophyRun): number => 1 + TROPHY.attackSpeed * trophyCount(run, 'attackSpeed');

/** The damage trophies' share of the §7.1 bonus bucket (+0.1 a pick). */
export const trophyDamage = (run: TrophyRun): number => TROPHY.damage * trophyCount(run, 'damage');

/** A special's damage after the trophies (+20% a pick). */
export const specialDamage = (run: TrophyRun, base: number): number => base * (1 + TROPHY.specialDamage * trophyCount(run, 'specialDamage'));

/** A special's recharge (ticks) after the trophies (−10% a pick, compounding, so it never reaches zero). */
export const specialCooldown = (run: TrophyRun, base: number): number =>
  Math.max(1, Math.round(base * Math.pow(1 - TROPHY.specialCooldown, trophyCount(run, 'specialCooldown'))));

/** Takes one trophy: its count goes up by one. Returns the new count. */
export function takeTrophy(run: TrophyRun, id: TrophyId): number {
  const t = (run.trophies ??= {});
  t[id] = trophyCount(run, id) + 1;
  return t[id]!;
}

/** What a trophy card says: its name, what one more pick gives, and the total before and after ("+10%" → "+20%"). */
export function trophyPreview(run: TrophyRun, id: TrophyId): { name: string; gain: string; from: string; to: string } {
  const n = trophyCount(run, id);
  const pc = (v: number): string => `${Math.round(v * 100)}%`;
  // An untaken trophy starts from a plain 0% (not "+0%" / "-0%").
  const was = (s: string): string => (n > 0 ? s : '0%');
  switch (id) {
    case 'attackSpeed':
      return { name: 'Quickened Hand', gain: `+${pc(TROPHY.attackSpeed)} attack speed`, from: was(`+${pc(TROPHY.attackSpeed * n)}`), to: `+${pc(TROPHY.attackSpeed * (n + 1))}` };
    case 'damage':
      return { name: 'Honed Edge', gain: `+${pc(TROPHY.damage)} damage`, from: was(`+${pc(TROPHY.damage * n)}`), to: `+${pc(TROPHY.damage * (n + 1))}` };
    case 'specialDamage':
      return { name: 'Gilded Special', gain: `+${pc(TROPHY.specialDamage)} special damage`, from: was(`+${pc(TROPHY.specialDamage * n)}`), to: `+${pc(TROPHY.specialDamage * (n + 1))}` };
    case 'specialCooldown': {
      const left = (k: number): number => 1 - Math.pow(1 - TROPHY.specialCooldown, k);
      return { name: 'Wound Spring', gain: `Special recharges ${pc(TROPHY.specialCooldown)} faster`, from: was(`-${pc(left(n))}`), to: `-${pc(left(n + 1))}` };
    }
  }
}
