/**
 * P3-BZ-T08: the Ace sanctum. One symmetric free layout registered for AC, AD, AH and AS (sanctum bucket); the
 * fountain centre-bottom, the chest on the dais above it; biome COURT's hall `court-sanctum-<s>` when registered, else
 * `sanctum-<S>`, else the suit's; the keeper is unseen and harmless, dresses the hall once and announces COURT's room.
 */
import { afterEach, describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { SANCTUM_GRID, SANCTUM_SPOTS } from '../../src/content/bazaar/sanctum/layout.ts';
import { SANCTUM_CUES } from '../../src/content/bazaar/sanctum/cues.ts';
import { keeper } from '../../src/content/bazaar/sanctum/keeper.ts';
import { BASIN_H, BASIN_W, CHEST_H, CHEST_W, STATUES_H, STATUES_W, basinFrames, chestFrame, rayTexture, roseWindow, statueFrames } from '../../src/content/bazaar/sanctum/art.ts';
import { sanctumBiome, setSanctumBiomeProbe } from '../../src/content/bazaar/sanctum/levels.ts';
import type { Actor, HitInfo } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { fakeContext } from '../helpers/actor.ts';

const reg = createRegistry([core, bazaar]);
const ACES = ['AC', 'AD', 'AH', 'AS'] as const;

afterEach(() => setSanctumBiomeProbe(() => false));

describe('the Ace sanctum (P3-BZ-T08, BIBLE §10)', () => {
  it('is one free layout for the four Aces, in the sanctum bucket (≤ 48×36, 250–650 air)', () => {
    for (const id of ACES) {
      const def = reg.level(id);
      expect(def.id).toBe(id);
      expect(def.layout).toBe('free');
      expect(def.grid).toBe(SANCTUM_GRID);
    }
    const w = SANCTUM_GRID[0]!.length;
    expect(SANCTUM_GRID.every((r) => r.length === w)).toBe(true);
    expect(w).toBeLessThanOrEqual(48);
    expect(SANCTUM_GRID.length).toBeLessThanOrEqual(36);
    const air = SANCTUM_GRID.join('').split('').filter((c) => c !== '#' && c !== '%').length;
    expect(air).toBeGreaterThanOrEqual(250);
    expect(air).toBeLessThanOrEqual(650);
  });

  it('is mirror-symmetric (but for S, E and the keeper), fountain centre-bottom, chest on the dais above it', () => {
    const plain = (c: string): string => ('SEk'.includes(c) ? '.' : c);
    for (const row of SANCTUM_GRID) expect([...row].map(plain).join('')).toBe([...row].map(plain).reverse().join(''));
    const w = SANCTUM_GRID[0]!.length;
    const f = SANCTUM_SPOTS.fountain;
    const c = SANCTUM_SPOTS.chest;
    expect(SANCTUM_GRID[f.y]![f.x]).toBe('f');
    expect(SANCTUM_GRID[c.y]![c.x]).toBe('c');
    expect(f.x).toBe((w - 1) / 2);
    expect(c.x).toBe(f.x);
    expect(c.y).toBeLessThan(f.y);
    expect(SANCTUM_GRID[f.y + 1]![f.x]).toBe('#'); // the fountain stands on the floor…
    expect(SANCTUM_GRID.slice(f.y + 1).every((r) => /^#+$/.test(r))).toBe(true); // …the lowest air row
    expect(SANCTUM_GRID[c.y + 1]![c.x]).toBe('#'); // the chest stands on the dais
  });

  it('builds with the fountain, the chest and the keeper; no seals, no enemies', () => {
    const lvl = buildLevel(reg.level('AS'), parseCard('AS'));
    const ids = lvl.entities.map((e) => e.id);
    expect(ids).toContain('fountain');
    expect(ids).toContain('chest');
    expect(ids).toContain('bazaar-keeper-S');
    expect(ids.filter((i) => reg.enemy(i) && !i.startsWith('bazaar-keeper'))).toEqual([]);
    expect(SANCTUM_GRID.join('')).not.toContain('P');
  });

  it("picks COURT's hall, else sanctum-<S>, when a pack registers it, else the suit biome", () => {
    expect(sanctumBiome('C')).toBe('C');
    expect(reg.level('AC').biome).toBe('C');
    setSanctumBiomeProbe((id) => id === 'sanctum-C');
    expect(reg.level('AC').biome).toBe('sanctum-C');
    expect(reg.level('AD').biome).toBe('D');
    setSanctumBiomeProbe((id) => id === 'sanctum-C' || id === 'court-sanctum-c');
    expect(reg.level('AC').biome).toBe('court-sanctum-c');
  });

  it('keeps an unseen, harmless keeper that dresses the hall once', () => {
    const def = keeper('H');
    expect(def.contactDamage).toBe(0);
    expect(def.threat).toBe(0);
    expect(def.hitbox.w * def.hitbox.h).toBe(0);
    const { ctx, log } = fakeContext();
    const self = { x: 10, y: 3, hp: 999, maxHp: 999, vx: 0, vy: 0, gravity: 1, collides: true } as unknown as Actor<{ t: number }>;
    (self as { state: { t: number } }).state = def.brain.init(self, ctx);
    expect(self.gravity).toBe(0);
    for (let i = 0; i < 5; i++) def.brain.tick(self, ctx);
    const dress = log.events.filter((e) => e.kind === 'vfx' && e.id === 'bazaar.sanctum');
    expect(dress).toHaveLength(1);
    expect(log.events.filter((e) => e.kind === 'vfx' && e.id === 'court.arena.install')).toHaveLength(1);
    expect(def.brain.onHit!(self, { damage: 9 } as HitInfo, ctx)).toBe(0);
  });

  it('has its art at display size per suit (P3-BZ-T09): basin 48×32 (4 idle, 4 drain, dry), statues, chest, window, rays', () => {
    for (const suit of ['C', 'D', 'H', 'S'] as const) {
      const b = basinFrames(suit);
      expect(b.idle).toHaveLength(4);
      expect(b.drain).toHaveLength(4);
      for (const f of [...b.idle, ...b.drain, b.drained]) expect(f).toMatchObject({ w: BASIN_W, h: BASIN_H });
      expect(new Set(b.idle.map((f) => f.px.join())).size).toBe(4); // it shimmers
      expect(b.drained.px.join()).not.toBe(b.idle[0]!.px.join());
      const st = statueFrames(suit);
      for (const f of [...st.idle, st.dry]) {
        expect(f).toMatchObject({ w: STATUES_W, h: STATUES_H });
        // Mirror-symmetric (the pair faces the basin).
        for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w / 2; x++) expect(f.px[y * f.w + x]).toBe(f.px[y * f.w + f.w - 1 - x]);
      }
      expect(chestFrame(suit, false)).toMatchObject({ w: CHEST_W, h: CHEST_H });
      expect(chestFrame(suit, true).px.join()).not.toBe(chestFrame(suit, false).px.join());
      expect(roseWindow(suit).w).toBe(80);
      expect(rayTexture(suit).px.some((c) => c !== '')).toBe(true);
    }
  });

  it('has two unmistakable sips (P3-BZ-T10): the gulp deep, long, loud with a choir; the sip high, short, thin, no chime', () => {
    // The framework plays `fountain.gulp|sip`: BAZAAR's recipes override core's under those ids too.
    expect(reg.cue('fountain.gulp')).toBe(SANCTUM_CUES.find((c) => c.id === 'fountain.gulp'));
    expect(reg.cue('fountain.sip')).toBe(SANCTUM_CUES.find((c) => c.id === 'fountain.sip'));
    for (const id of ['sanctum.fountain.gulp', 'sanctum.fountain.sip', 'sanctum.fountain.drain', 'sanctum.chest']) expect(reg.cue(id)).toBeDefined();
    const gulp = reg.cue('sanctum.fountain.gulp')!;
    const sip = reg.cue('sanctum.fountain.sip')!;
    const end = (c: typeof gulp): number => Math.max(...c.layers.map((l) => (l.at ?? 0) + l.attack + (l.hold ?? 0) + l.decay));
    const loud = (c: typeof gulp): number => c.layers.reduce((s, l) => s + l.gain, 0);
    const lowest = (c: typeof gulp): number => Math.min(...c.layers.filter((l) => l.wave !== 'noise').map((l) => l.freq));
    expect(end(gulp)).toBeGreaterThan(end(sip) * 2);
    expect(loud(gulp)).toBeGreaterThan(loud(sip) * 5);
    expect(lowest(gulp)).toBeLessThan(150);
    expect(lowest(sip)).toBeGreaterThan(1000);
    expect(sip.layers.some((l) => l.wave === 'saw')).toBe(false); // no choir
    expect(sip.layers.some((l) => (l.freqEnd ?? l.freq) < l.freq * 0.5 && l.wave !== 'noise')).toBe(true); // it deflates
  });
});
