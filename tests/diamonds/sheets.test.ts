/** ♦ sheets vs defs (P3-DI-T26): every view anim names a clip in its sheet with that many frames; windups fit the brain. */
import { describe, expect, it } from 'vitest';
import ballistaSheet from '../../assets/diamonds/grids/diamonds-ballista.grid.ts';
import brigandSheet from '../../assets/diamonds/grids/diamonds-brigand.grid.ts';
import knightSheet from '../../assets/diamonds/grids/diamonds-knight-errant.grid.ts';
import lancerSheet from '../../assets/diamonds/grids/diamonds-lancer-knight.grid.ts';
import archerSheet from '../../assets/diamonds/grids/diamonds-longbow-archer.grid.ts';
import shieldbearerSheet from '../../assets/diamonds/grids/diamonds-shieldbearer.grid.ts';
import squireSheet from '../../assets/diamonds/grids/diamonds-squire.grid.ts';
import hawkSheet from '../../assets/diamonds/grids/diamonds-war-hawk.grid.ts';
import { BALLISTA, BALLISTA_DEF, BALLISTA_VARIANTS } from '../../src/content/diamonds/enemies/ballista.ts';
import { BRIGAND, BRIGAND_DEF, BRIGAND_VARIANTS } from '../../src/content/diamonds/enemies/brigand.ts';
import { KNIGHT_ERRANT, KNIGHT_ERRANT_DEF } from '../../src/content/diamonds/enemies/knightErrant.ts';
import { LANCER, LANCER_KNIGHT_DEF, LANCER_VARIANTS } from '../../src/content/diamonds/enemies/lancerKnight.ts';
import { ARCHER, ARCHER_VARIANTS, LONGBOW_ARCHER_DEF } from '../../src/content/diamonds/enemies/longbowArcher.ts';
import { SHIELDBEARER, SHIELDBEARER_DEF, SHIELDBEARER_VARIANTS } from '../../src/content/diamonds/enemies/shieldbearer.ts';
import { SQUIRE, SQUIRE_DEF } from '../../src/content/diamonds/enemies/squire.ts';
import { HAWK_VARIANTS, WAR_HAWK, WAR_HAWK_DEF } from '../../src/content/diamonds/enemies/warHawk.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import type { EnemyDef } from '../../src/schema/index.ts';
import { ACTORS, TICK_HZ } from '../../src/sim/tuning.ts';

const PAIRS: readonly (readonly [EnemyDef<never>, GridSheet])[] = [
  [SQUIRE_DEF as EnemyDef<never>, squireSheet],
  [LONGBOW_ARCHER_DEF as EnemyDef<never>, archerSheet],
  [WAR_HAWK_DEF as EnemyDef<never>, hawkSheet],
  [SHIELDBEARER_DEF as EnemyDef<never>, shieldbearerSheet],
  [LANCER_KNIGHT_DEF as EnemyDef<never>, lancerSheet],
  [KNIGHT_ERRANT_DEF as EnemyDef<never>, knightSheet],
  [BALLISTA_DEF as EnemyDef<never>, ballistaSheet],
  [BRIGAND_DEF as EnemyDef<never>, brigandSheet],
];

/** Ticks before a clip shows its last frame. */
const lastFrameAt = (frames: number, fps: number): number => ((frames - 1) * TICK_HZ) / fps;

describe('♦ sheets', () => {
  for (const [def, sheet] of PAIRS)
    it(`${def.id}: every anim is a sheet clip with its frame count`, () => {
      expect(def.view.sheet).toBe(sheet.id);
      for (const [name, spec] of Object.entries(def.view.anims)) {
        const n = typeof spec.frames === 'number' ? spec.frames : spec.frames.length;
        expect(sheet.clips[name]?.length, `${def.id} ${name}`).toBe(n);
      }
    });

  it('the squire: the windup shows its last (glint) frame before the release, the death fits its ticks', () => {
    const a = SQUIRE_DEF.view.anims;
    for (const [clip, v] of [['windup', 'sword'], ['windupSpear', 'spear'], ['bareWindupSpear', 'spear']] as const) {
      const spec = a[clip]!;
      const release = Math.max(ACTORS.minWindup, SQUIRE.variants[v].windup);
      expect(lastFrameAt(spec.frames as number, spec.fps)).toBeLessThan(release);
    }
    for (const clip of ['recover', 'bareRecover', 'recoverSpear', 'bareRecoverSpear']) {
      const r = a[clip]!;
      expect(lastFrameAt(r.frames as number, r.fps), clip).toBeLessThan(SQUIRE.recover);
    }
    const d = a['death']!;
    expect(lastFrameAt(d.frames as number, d.fps)).toBeLessThan(ACTORS.deathTicks);
  });

  it('the archer: each draw shows its glint frame before the loose, the loose and the duck fit their stages, the death its ticks', () => {
    const a = LONGBOW_ARCHER_DEF.view.anims;
    const at = (name: string, v: string): string => (v === 'longbow' ? name : `${name}${v[0]!.toUpperCase()}${v.slice(1)}`);
    for (const v of ARCHER_VARIANTS) {
      const k = ARCHER.variants[v];
      const w = a[at('windup', v)]!;
      const release = Math.max(ACTORS.minWindup, k.windup);
      expect(lastFrameAt(w.frames as number, w.fps)).toBeLessThan(release);
      expect(lastFrameAt(w.frames as number, w.fps)).toBeGreaterThan(release - 12);
      const l = a[at('attack', v)]!;
      expect(lastFrameAt(l.frames as number, l.fps)).toBeLessThan(ARCHER.loose + (k.shots - 1) * k.spacing);
      const d = a[at('duck', v)]!;
      expect(lastFrameAt(d.frames as number, d.fps)).toBeLessThan(ARCHER.duck);
      const x = a[at('death', v)]!;
      expect(lastFrameAt(x.frames as number, x.fps)).toBeLessThan(ACTORS.deathTicks);
    }
  });

  it('the war hawk: the tell shows its glint frame before the stoop, the pullout fits its ticks, the death its own', () => {
    const a = WAR_HAWK_DEF.view.anims;
    for (const v of HAWK_VARIANTS) {
      const w = a[v === 'hawk' ? 'windup' : 'windupFalcon']!;
      const release = Math.max(ACTORS.minWindup, WAR_HAWK.variants[v].tell);
      expect(lastFrameAt(w.frames as number, w.fps)).toBeLessThan(release);
      expect(lastFrameAt(w.frames as number, w.fps)).toBeGreaterThan(release - 12);
      const p = a[v === 'hawk' ? 'pullout' : 'pulloutFalcon']!;
      expect(lastFrameAt(p.frames as number, p.fps)).toBeLessThan(24);
      const d = a[v === 'hawk' ? 'death' : 'deathFalcon']!;
      expect(lastFrameAt(d.frames as number, d.fps)).toBeLessThan(ACTORS.deathTicks);
    }
  });

  it('the shieldbearer: the windup shows its glint frame before the drive, the drive, recovery, block and death fit their ticks', () => {
    const a = SHIELDBEARER_DEF.view.anims;
    const last = (name: string): number => lastFrameAt(a[name]!.frames as number, a[name]!.fps);
    for (const v of SHIELDBEARER_VARIANTS) {
      const k = SHIELDBEARER.variants[v];
      const at = (name: string): string => (v === 'tower' ? name : `${name}Pike`);
      const release = Math.max(ACTORS.minWindup, k.windup);
      expect(last(at('windup'))).toBeLessThan(release);
      expect(last(at('windup'))).toBeGreaterThan(release - 12);
      expect(last(at('attack'))).toBeLessThan(k.active);
      expect(last(at('recover'))).toBeLessThan(k.recover);
      expect(last(at('block'))).toBeLessThan(SHIELDBEARER.block);
      expect(last(at('death'))).toBeLessThan(ACTORS.deathTicks);
    }
  });

  it('the lancer knight: the windup and the wheel show their glint frames on the brain glint ticks, the halt and death fit theirs', () => {
    const a = LANCER_KNIGHT_DEF.view.anims;
    const last = (name: string): number => lastFrameAt(a[name]!.frames as number, a[name]!.fps);
    for (const v of LANCER_VARIANTS) {
      const at = (name: string): string => (v === 'lancer' ? name : `${name}Jouster`);
      for (const [clip, len] of [['windup', LANCER.windup], ['wheel', LANCER.wheel]] as const) {
        const release = Math.max(ACTORS.minWindup, len);
        expect(last(at(clip))).toBeLessThan(release);
        expect(last(at(clip))).toBeGreaterThan(release - 12);
        expect(Math.ceil(last(at(clip)))).toBe(LANCER.glintAt[clip]);
      }
      expect(last(at('recover'))).toBeLessThan(LANCER.halt);
      expect(last(at('death'))).toBeLessThan(ACTORS.deathTicks);
    }
    expect(lancerSheet.clips['death']).not.toEqual(lancerSheet.clips['deathJouster']);
  });

  it('the knight-errant: each windup shows its glint frame on the brain glint tick, every move clip fits its stage', () => {
    const K = KNIGHT_ERRANT;
    const a = KNIGHT_ERRANT_DEF.view.anims;
    const last = (name: string): number => lastFrameAt(a[name]!.frames as number, a[name]!.fps);
    for (const [clip, len, at] of [['windup', K.combo.windup, K.glintAt.combo], ['brace', K.shield.windup, K.glintAt.shield], ['oath', K.oath.windup, K.glintAt.oath]] as const) {
      const release = Math.max(ACTORS.minWindup, len);
      expect(last(clip), clip).toBeLessThan(release);
      expect(last(clip), clip).toBeGreaterThan(release - 12);
      expect(Math.ceil(last(clip)), clip).toBe(at);
    }
    for (const s of ['slash1', 'slash2', 'slash3']) expect(last(s), s).toBeLessThan(K.combo.active);
    for (const s of ['slashBack', 'slashBack2']) expect(last(s), s).toBeLessThan(K.combo.gap);
    expect(last('thrust')).toBeLessThan(K.parry.active);
    expect(last('parried')).toBeLessThan(K.parry.minDelay);
    expect(last('recover')).toBeLessThan(Math.min(K.combo.recover, K.parry.recover, K.parry.open, K.shield.halt));
    expect(last('reel')).toBeLessThan(K.shield.reel);
    expect(last('kneel')).toBeLessThan(K.oath.recover);
    expect(last('death')).toBeLessThan(ACTORS.deathTicks);
  });

  it('the ballista: the crank shows its glint frame on the brain glint tick, the loose, recovery and death fit their ticks', () => {
    const a = BALLISTA_DEF.view.anims;
    const last = (name: string): number => lastFrameAt(a[name]!.frames as number, a[name]!.fps);
    const frameAt = (name: string, t: number): number => Math.floor((t * a[name]!.fps) / TICK_HZ);
    for (const v of BALLISTA_VARIANTS) {
      const k = BALLISTA.variants[v];
      const at = (name: string): string => (v === 'ballista' ? name : `${name}Repeater`);
      const release = Math.max(ACTORS.minWindup, k.windup);
      expect(last(at('windup'))).toBeLessThan(release);
      expect(last(at('windup'))).toBeGreaterThan(release - 12);
      expect(Math.ceil(last(at('windup')))).toBe(BALLISTA.glintAt[v]);
      const live = BALLISTA.loose + (k.racks.length - 1) * k.spacing;
      expect(last(at('attack'))).toBeLessThan(live);
      // The repeater's last loose frame (the lower rack's shot) shows on the tick that rack looses.
      if (k.racks.length > 1) expect(frameAt(at('attack'), k.spacing)).toBe((a[at('attack')]!.frames as number) - 1);
      expect(last(at('recover'))).toBeLessThan(BALLISTA.recover);
      expect(last(at('death'))).toBeLessThan(ACTORS.deathTicks);
    }
    expect(ballistaSheet.clips['death']).not.toEqual(ballistaSheet.clips['deathRepeater']);
  });

  it('the brigand: the crouch shows its glint frame on the brain glint tick, the hop and recovery fit their ticks', () => {
    const a = BRIGAND_DEF.view.anims;
    const last = (name: string): number => lastFrameAt(a[name]!.frames as number, a[name]!.fps);
    for (const v of BRIGAND_VARIANTS) {
      const k = BRIGAND.variants[v];
      const at = (name: string): string => (v === 'cutthroat' ? name : `${name}Footpad`);
      const release = Math.max(ACTORS.minWindup, k.windup);
      expect(last(at('windup'))).toBeLessThan(release);
      expect(last(at('windup'))).toBeGreaterThan(release - 12);
      expect(Math.ceil(last(at('windup')))).toBe(BRIGAND.glintAt[v]);
      expect(last(at('recover'))).toBeLessThan(k.recover);
      expect(last(at('death'))).toBeLessThan(ACTORS.deathTicks);
    }
    // The hop's frames span its airborne ticks (up at `hop.vy` against the actors' gravity).
    expect(last('hopFootpad')).toBeLessThan((2 * BRIGAND.hop.vy * TICK_HZ) / ACTORS.gravity);
    expect(brigandSheet.clips['death']).not.toEqual(brigandSheet.clips['deathFootpad']);
  });
});
