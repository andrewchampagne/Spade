/**
 * The Jacks' swarm trials (J♣ J♠ J♦ J♥): one open platform each, built from the shared footprint and wave tables in
 * `../trialSpec.ts`. Open air is ':' (no backwall) so the room's painted sky shows everywhere; the floor is the only
 * terrain; the perches are one-ways. The Seal (the trial's boss) is placed at the centre; the stage manager and the
 * watch gate sit sealed inside the floor. Pure.
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';
import { TRIAL, TRIALS, type TrialDef } from '../trialSpec.ts';

function platform(): string[] {
  const { w, h, floorRow } = TRIAL;
  const g: string[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, () => (y >= floorRow ? '#' : ':')));
  for (const [y, x0, x1] of TRIAL.perches) for (let x = x0; x <= x1; x++) g[y]![x] = '=';
  g[TRIAL.start.y]![TRIAL.start.x] = 'S';
  g[TRIAL.exit.y]![TRIAL.exit.x] = 'E';
  g[TRIAL.gate.y]![TRIAL.gate.x] = '!';
  g[TRIAL.stage.y]![TRIAL.stage.x] = '.';
  return g.map((r) => r.join(''));
}

const ring = (t: TrialDef): ArenaDef => ({
  id: 'trial',
  rect: TRIAL.ring,
  trigger: 'enter',
  waves: t.waves.map((w) => w.map(([enemy, x, y, delay]) => ({ enemy, x, y, delay }))),
});

const level = (t: TrialDef): LevelDef => ({
  id: t.card,
  name: t.room,
  biome: `court-${t.card.toLowerCase()}`,
  grid: platform(),
  legend: {},
  entities: [
    { id: t.boss, x: TRIAL.seal.x, y: TRIAL.seal.y },
    { id: 'court-stage', x: TRIAL.stage.x, y: TRIAL.stage.y },
  ],
  arenas: [ring(t)],
  notes:
    `${t.title}: a swarm trial on an open platform in the sky (the user, 2026-12-10: "a swarming trial chamber thats a very open, epic platform"). ` +
    'Step into the ring and four waves pour in on summoning circles; the Seal watches from above, its bar draining with every kill; ' +
    'when the last falls it descends: strike it to claim the trial and open the gate.',
});

export const [JC, JS, JD, JH] = TRIALS.map(level) as [LevelDef, LevelDef, LevelDef, LevelDef];
