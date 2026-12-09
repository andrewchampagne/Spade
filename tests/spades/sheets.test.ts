/** ♠ sheets vs defs (P3-SP-T03): every view anim names a clip in its sheet with that many frames; the clips fit the brains' ticks. */
import { describe, expect, it } from 'vitest';
import acolyteSheet from '../../assets/spades/grids/spades-acolyte.grid.ts';
import archangelSheet from '../../assets/spades/grids/spades-archangel.grid.ts';
import bellSheet from '../../assets/spades/grids/spades-bell.grid.ts';
import bellWardenSheet from '../../assets/spades/grids/spades-bell-warden.grid.ts';
import gloomTotemSheet from '../../assets/spades/grids/spades-gloom-totem.grid.ts';
import gravediggerSheet from '../../assets/spades/grids/spades-gravedigger.grid.ts';
import hollowReaperSheet from '../../assets/spades/grids/spades-hollow-reaper.grid.ts';
import inkletSheet from '../../assets/spades/grids/spades-inklet.grid.ts';
import inklingSheet from '../../assets/spades/grids/spades-inkling.grid.ts';
import mourningAngelSheet from '../../assets/spades/grids/spades-mourning-angel.grid.ts';
import scytheSheet from '../../assets/spades/grids/spades-scythe.grid.ts';
import scythebearerSheet from '../../assets/spades/grids/spades-scythebearer.grid.ts';
import wraithSheet from '../../assets/spades/grids/spades-wraith.grid.ts';
import { ACOLYTE, ACOLYTE_SCYTHE_DEF, ACOLYTE_VARIANTS, SCYTHE_ACOLYTE_DEF } from '../../src/content/spades/enemies/acolyte.ts';
import { ARCHANGEL, ARCHANGEL_DEF } from '../../src/content/spades/enemies/archangel.ts';
import { BELL_DEF } from '../../src/content/spades/enemies/bell.ts';
import { BELL_WARDEN, BELL_WARDEN_DEF, BELL_WARDEN_VARIANTS } from '../../src/content/spades/enemies/bellWarden.ts';
import { GLOOM_TOTEM, GLOOM_TOTEM_DEF } from '../../src/content/spades/enemies/gloomTotem.ts';
import { GRAVEDIGGER, GRAVEDIGGER_DEF, GRAVEDIGGER_VARIANTS } from '../../src/content/spades/enemies/gravedigger.ts';
import { HOLLOW_REAPER, HOLLOW_REAPER_DEF } from '../../src/content/spades/enemies/hollowReaper.ts';
import { INKLET, INKLET_DEF } from '../../src/content/spades/enemies/inklet.ts';
import { INKLING, INKLING_DEF, type HopKit } from '../../src/content/spades/enemies/inkling.ts';
import { MOURNING_ANGEL, MOURNING_ANGEL_DEF } from '../../src/content/spades/enemies/mourningAngel.ts';
import { SCYTHEBEARER, SCYTHEBEARER_DEF, SCYTHEBEARER_VARIANTS } from '../../src/content/spades/enemies/scythebearer.ts';
import { WRAITH, WRAITH_DEF } from '../../src/content/spades/enemies/wraith.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import type { EnemyDef } from '../../src/schema/index.ts';
import { ACTORS, TICK_HZ } from '../../src/sim/tuning.ts';

const PAIRS: readonly (readonly [EnemyDef<never>, GridSheet])[] = [
  [INKLING_DEF as EnemyDef<never>, inklingSheet],
  [INKLET_DEF as EnemyDef<never>, inkletSheet],
  [GRAVEDIGGER_DEF as EnemyDef<never>, gravediggerSheet],
  [BELL_DEF as EnemyDef<never>, bellSheet],
  [ARCHANGEL_DEF as EnemyDef<never>, archangelSheet],
  [WRAITH_DEF as EnemyDef<never>, wraithSheet],
  [SCYTHE_ACOLYTE_DEF as EnemyDef<never>, acolyteSheet],
  [MOURNING_ANGEL_DEF as EnemyDef<never>, mourningAngelSheet],
  [GLOOM_TOTEM_DEF as EnemyDef<never>, gloomTotemSheet],
  [BELL_WARDEN_DEF as EnemyDef<never>, bellWardenSheet],
  [SCYTHEBEARER_DEF as EnemyDef<never>, scythebearerSheet],
  [HOLLOW_REAPER_DEF as EnemyDef<never>, hollowReaperSheet],
];

/** Ticks before a clip shows its last frame. */
const lastFrameAt = (frames: number, fps: number): number => ((frames - 1) * TICK_HZ) / fps;
const last = (def: EnemyDef<never>, name: string): number => {
  const a = def.view.anims[name]!;
  return lastFrameAt(a.frames as number, a.fps);
};

describe('♠ sheets', () => {
  for (const [def, sheet] of PAIRS)
    it(`${def.id}: every anim is a sheet clip with its frame count; the required clips are there`, () => {
      expect(def.view.sheet).toBe(sheet.id);
      for (const [name, spec] of Object.entries(def.view.anims)) {
        const n = typeof spec.frames === 'number' ? spec.frames : spec.frames.length;
        expect(sheet.clips[name]?.length, `${def.id} ${name}`).toBe(n);
      }
      for (const k of ['idle', 'move', 'windup', 'attack', 'hurt', 'death']) expect(def.view.anims[k], `${def.id} ${k}`).toBeDefined();
    });

  it('the blots: the squash shows its eye-flare frame on the brain glint tick; the hop, the splat and the death fit', () => {
    for (const [def, k] of [[INKLING_DEF, INKLING], [INKLET_DEF, INKLET]] as const) {
      const d = def as EnemyDef<never>;
      const kit: HopKit = k;
      expect(Math.round(last(d, 'windup'))).toBe(kit.glintAt);
      expect(last(d, 'windup')).toBeLessThan(kit.windup);
      expect(last(d, 'attack')).toBeLessThan(((2 * kit.vy) / ACTORS.gravity) * TICK_HZ);
      expect(last(d, 'land')).toBeLessThanOrEqual(kit.land);
      expect(last(d, 'death')).toBeLessThan(ACTORS.deathTicks);
    }
  });

  it('the gravedigger: the windup shows its glint frame on the brain glint tick; the strike, the recovery and the death fit', () => {
    const d = GRAVEDIGGER_DEF as EnemyDef<never>;
    for (const v of GRAVEDIGGER_VARIANTS) {
      const k = GRAVEDIGGER.variants[v];
      const at = (name: string): string => (v === 'digger' ? name : `${name}Sexton`);
      expect(Math.round(last(d, at('windup')))).toBe(k.glintAt);
      expect(last(d, at('windup'))).toBeLessThan(Math.max(ACTORS.minWindup, k.windup));
      // The impact frame (the strike's second) shows by the tick its box goes live; the clip ends inside the strike.
      const a = d.view.anims[at('attack')]!;
      expect(TICK_HZ / a.fps).toBeLessThanOrEqual(k.hitFrom + 1);
      expect(last(d, at('attack'))).toBeLessThanOrEqual(k.strike);
      expect(last(d, at('recover'))).toBeLessThan(k.recover);
      expect(last(d, at('death'))).toBeLessThan(ACTORS.deathTicks);
    }
    expect(gravediggerSheet.clips['death']).not.toEqual(gravediggerSheet.clips['deathSexton']);
  });

  it('the mourning angel: the raise shows its glint frame on the brain glint tick; the cleave lands on its impact tick; the recovery and the death fit', () => {
    const d = MOURNING_ANGEL_DEF as EnemyDef<never>;
    const M = MOURNING_ANGEL;
    expect(Math.round(last(d, 'windup'))).toBe(M.glintAt);
    const a = d.view.anims['attack']!;
    expect(Math.floor((M.impactAt * a.fps) / TICK_HZ + 1e-9)).toBe(2);
    expect(last(d, 'attack')).toBeLessThan(M.strike);
    expect(last(d, 'recover')).toBeLessThan(M.recover);
    expect(last(d, 'death')).toBeLessThan(ACTORS.deathTicks);
    expect(mourningAngelSheet.palette.length - 1).toBeLessThanOrEqual(16);
  });

  it('the gloom totem: the wake shows its glint frame on the brain glint tick; the burst, the closing and the death fit', () => {
    const d = GLOOM_TOTEM_DEF as EnemyDef<never>;
    const G = GLOOM_TOTEM;
    expect(Math.round(last(d, 'windup'))).toBe(G.glintAt);
    expect(last(d, 'attack')).toBeLessThan(G.burst);
    expect(last(d, 'recover')).toBeLessThan(G.close);
    expect(last(d, 'death')).toBeLessThan(ACTORS.deathTicks);
    expect(gloomTotemSheet.palette.length - 1).toBeLessThanOrEqual(16);
  });

  it('the bell warden: the toll and the wind show their glint frames on the brain glint ticks; the ring, the bash, the hum, the haul, the block and the death fit', () => {
    const d = BELL_WARDEN_DEF as EnemyDef<never>;
    const T = BELL_WARDEN.toll;
    const W = BELL_WARDEN.bash;
    for (const v of BELL_WARDEN_VARIANTS) {
      const at = (name: string): string => (v === 'bell' ? name : `${name}Censer`);
      expect(Math.round(last(d, at('toll')))).toBe(T.glintAt);
      expect(Math.round(last(d, at('windup')))).toBe(W.glintAt);
      expect(last(d, at('ring'))).toBeLessThan(T.ring);
      // The bash's impact frame (its second) shows by the tick its box goes live; the clip ends inside the bash.
      expect(TICK_HZ / d.view.anims[at('attack')]!.fps).toBeLessThanOrEqual(W.hitFrom + 1);
      expect(last(d, at('attack'))).toBeLessThanOrEqual(W.strike);
      expect(last(d, at('hum'))).toBeLessThan(T.recover);
      expect(last(d, at('recover'))).toBeLessThan(W.recover);
      expect(last(d, at('block'))).toBeLessThan(BELL_WARDEN.block);
      expect(last(d, at('death'))).toBeLessThan(ACTORS.deathTicks);
    }
    expect(bellWardenSheet.clips['idle']).not.toEqual(bellWardenSheet.clips['idleCenser']);
    expect(bellWardenSheet.palette.length - 1).toBeLessThanOrEqual(16);
  });

  it('the scythebearer: the wind and the raise show their glint frames on the brain glint ticks; the sweep, the chop, the haul and the death fit', () => {
    const d = SCYTHEBEARER_DEF as EnemyDef<never>;
    for (const v of SCYTHEBEARER_VARIANTS) {
      const W = v === 'reaper' ? SCYTHEBEARER.sweep : SCYTHEBEARER.chop;
      const at = (name: string): string => (v === 'reaper' ? name : `${name}Headsman`);
      expect(Math.round(last(d, at('windup')))).toBe(W.glintAt);
      expect(last(d, at('windup'))).toBeLessThan(W.windup);
      // The blade is in front (the attack's second frame) by the tick its arc or box goes live; the clip ends inside the swing.
      expect(TICK_HZ / d.view.anims[at('attack')]!.fps).toBeLessThanOrEqual(W.hitFrom);
      expect(last(d, at('attack'))).toBeLessThan(W.strike);
      expect(last(d, at('recover'))).toBeLessThan(W.recover);
      expect(last(d, at('death'))).toBeLessThan(ACTORS.deathTicks);
    }
    expect(scythebearerSheet.clips['idle']).not.toEqual(scythebearerSheet.clips['idleHeadsman']);
    expect(scythebearerSheet.palette.length - 1).toBeLessThanOrEqual(16);
  });

  it('the hollow reaper: each windup shows its glint frame on the brain glint tick; the strikes, the sink, the rise, the recoveries and the death fit', () => {
    const d = HOLLOW_REAPER_DEF as EnemyDef<never>;
    const R = HOLLOW_REAPER;
    for (const [clip, at] of [['windup', R.combo.glintAt], ['reapWindup', R.reap.glintAt], ['lineWindup', R.line.glintAt]] as const) expect(Math.round(last(d, clip)), clip).toBe(at);
    // Each strike shows the blade in front (its second frame) by the tick it goes live, and ends inside its active ticks.
    expect(last(d, 'attack')).toBeLessThan(R.combo.active);
    expect(TICK_HZ / d.view.anims['attack']!.fps).toBeLessThanOrEqual(R.combo.hits[0]! + R.combo.hitTicks);
    expect(TICK_HZ / d.view.anims['reap']!.fps).toBeLessThanOrEqual(R.reap.hitFrom);
    expect(last(d, 'reap')).toBeLessThan(R.reap.active);
    expect(TICK_HZ / d.view.anims['line']!.fps).toBeLessThanOrEqual(R.line.hitFrom);
    expect(last(d, 'line')).toBeLessThan(R.line.active);
    expect(last(d, 'stuck')).toBeLessThan(R.reap.recover);
    expect(last(d, 'sink')).toBeLessThan(R.pool.windup);
    expect(last(d, 'rise')).toBeLessThan(R.pool.rise);
    expect(last(d, 'death')).toBeLessThan(ACTORS.deathTicks);
    // The pools' flipbook: 8 frames at 8 fps fill the brain's redraw period.
    expect(hollowReaperSheet.clips['pool']?.length).toBe(8);
    expect((8 / 8) * TICK_HZ).toBe(R.pool.every);
    expect(hollowReaperSheet.palette.length - 1).toBeLessThanOrEqual(16);
  });

  it('the archangel: the windup and the pillar show their glint frames on the brain glint ticks; the recovery, the cast and the death fit', () => {
    const d = ARCHANGEL_DEF as EnemyDef<never>;
    expect(Math.round(last(d, 'windup'))).toBe(ARCHANGEL.dive.glintAt);
    expect(Math.round(last(d, 'pillar'))).toBe(ARCHANGEL.pillar.glintAt);
    expect(last(d, 'recover')).toBeLessThan(ARCHANGEL.dive.recover);
    expect(last(d, 'cast')).toBeLessThan(ARCHANGEL.pillar.active + ARCHANGEL.pillar.recover);
    expect(last(d, 'death')).toBeLessThan(ACTORS.deathTicks);
    // The column flipbook: 6 frames, the same frame size (the view plays it centred 32 px over the floor).
    expect(archangelSheet.clips['column']?.length).toBe(6);
  });

  it('the wraith: the windup shows the claws’ glint frame on the brain glint tick; the lunge, the recovery, the fade edges and the death fit', () => {
    const d = WRAITH_DEF as EnemyDef<never>;
    const S = WRAITH.swipe;
    expect(Math.round(last(d, 'windup'))).toBe(S.glintAt);
    expect(last(d, 'attack')).toBeLessThan((S.lunge / S.speed) * TICK_HZ);
    expect(last(d, 'recover')).toBeLessThan(S.recover);
    expect(last(d, 'vanish')).toBeLessThan(WRAITH.phase.edge);
    expect(last(d, 'reform')).toBeLessThan(WRAITH.phase.edge);
    expect(last(d, 'death')).toBeLessThan(ACTORS.deathTicks);
  });

  it('the scythe acolyte: the windup shows the blade’s glint frame on the brain glint tick; the throw, the catch, the recovery and the death fit; its scythe spins in 8 frames', () => {
    const d = SCYTHE_ACOLYTE_DEF as EnemyDef<never>;
    const k = ACOLYTE.throw;
    for (const v of ACOLYTE_VARIANTS) {
      const at = (name: string): string => (v === 'acolyte' ? name : `${name}Abbess`);
      expect(Math.round(last(d, at('windup')))).toBe(k.glintAt);
      expect(last(d, at('windup'))).toBeLessThan(k.windup);
      expect(last(d, at('attack'))).toBeLessThanOrEqual(k.follow);
      expect(last(d, at('catch'))).toBeLessThanOrEqual(k.catchTicks);
      expect(last(d, at('recover'))).toBeLessThanOrEqual(k.recover - k.catchTicks);
      expect(last(d, at('death'))).toBeLessThan(ACTORS.deathTicks);
      for (const c of ['idleBare', 'moveBare']) expect(d.view.anims[at(c)], at(c)).toBeDefined();
    }
    expect(acolyteSheet.clips['idle']).not.toEqual(acolyteSheet.clips['idleAbbess']);
    const s = ACOLYTE_SCYTHE_DEF as EnemyDef<never>;
    expect(s.view.sheet).toBe(scytheSheet.id);
    for (const [name, spec] of Object.entries(s.view.anims)) expect(scytheSheet.clips[name]?.length, name).toBe(spec.frames);
    expect(s.view.anims['idle']?.frames).toBe(8);
  });
});
