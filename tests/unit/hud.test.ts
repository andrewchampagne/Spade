import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import { buildStatus, buildSummary } from '../../src/game/menus.ts';
import { hudFromRun, objectiveChip, sameHud, sealArrow } from '../../src/game/hud.ts';
import type { ViewPack } from '../../src/schema/index.ts';
import { BOONS } from '../../src/sim/boons.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { createLevelSim } from '../../src/sim/level/sim.ts';
import { newRun } from '../../src/sim/run.ts';
import { WARE_DEFS } from '../../src/sim/wares.ts';
import { badgeGrid, ICONS, KEY } from '../../src/ui/icons.ts';
import { createOverlayRegistry, OVERLAY_IDS, type Overlay, type OverlayId } from '../../src/ui/registry.ts';
import { store, toast } from '../../src/ui/store.ts';

const reg = createRegistry([core]);
const run = (opts: Parameters<typeof newRun>[2] = {}) => newRun(7, new RngStreams(7), opts);

describe('UI icons (DESIGN_BIBLE §17.2, §8.2)', () => {
  it('every grid is rectangular and uses only the colour key', () => {
    for (const [id, g] of Object.entries(ICONS)) {
      expect(g.rows.length, id).toBe(g.h);
      for (const row of g.rows) {
        expect(row.length, id).toBe(g.w);
        for (const ch of row) expect(ch === '.' || KEY[ch] !== undefined, `${id} '${ch}'`).toBe(true);
      }
    }
  });

  it('has the bible sizes: hearts 9×8, boons 12×16, Q/E/R cards and the badge 16×22, weapons 16×16', () => {
    const size = (id: string) => [ICONS[id]!.w, ICONS[id]!.h];
    expect(size('heart-full')).toEqual([9, 8]);
    expect(size('heart-empty')).toEqual([9, 8]);
    for (const b of BOONS) {
      expect(size(`boon-${b.id}`)).toEqual([12, 16]);
      expect(size(`slot-${b.id}`)).toEqual([16, 22]);
    }
    for (const w of ['edge', 'hammer', 'shotgun', 'cards', 'staff']) expect(size(`weapon-${w}`)).toEqual([16, 16]);
    for (const w of WARE_DEFS) expect(ICONS[`ware-${w.id}`], w.id).toBeDefined();
    for (const id of ['4C', 'KH', 'AS', 'JK1', 'JKL2', 'RULES', 'V-BISHOP', 'GOD'] as const) {
      const g = badgeGrid(id, 1);
      expect([g.w, g.h], id).toEqual([16, 22]);
    }
  });

  it('paints red suits red and black suits plum on the badge', () => {
    expect(badgeGrid('7H').rows.join('')).toContain('r');
    expect(badgeGrid('7S').rows.join('')).not.toContain('r');
  });
});

describe('HUD glue (src/game/hud.ts)', () => {
  it('copies the run: hearts, gold, tier, boons, weapon, Q/E/R slots', () => {
    const r = run({ hearts: 3, gold: 123, tier: 2, boons: ['iris', 'valkyrie', 'ra'], weapon: 'hammer' });
    r.n = 19;
    const h = hudFromRun(r, null);
    expect([h.hearts, h.maxHearts, h.gold, h.tier, h.weapon]).toEqual([3, 10, 123, 2, 'hammer']);
    expect(h.boons).toEqual(['iris', 'valkyrie', 'ra']);
    expect(h.cooldowns.q.state).toBe('ready');
    expect(h.cooldowns.e.state).toBe('unclaimed');
    expect(h.cooldowns.r.state).toBe('ready');
    r.raUsed = true;
    expect(hudFromRun(r, null).cooldowns.r.state).toBe('spent');
    expect(h.objective).toBeNull();
  });

  it('writes the objective chip and the seal arrow from the level sim', () => {
    expect(objectiveChip(7, 4, false)).toEqual({ text: 'Seals 3/7', open: false });
    expect(objectiveChip(7, 0, true)).toEqual({ text: 'The way is open', open: true });
    expect(objectiveChip(0, 0, true)).toBeNull();
    const r = run();
    const sim = createLevelSim(buildLevel(reg.level('2C'), parseCard('2C')), r, reg, 1);
    const h = hudFromRun(r, sim);
    expect(h.card).toBe('2C');
    expect(h.objective).toEqual({ text: 'Seals 0/2', open: false });
    // Two seals left: the arrow points somewhere, snapped to 45°.
    const a = sealArrow(sim);
    expect(a).not.toBeNull();
    expect(Math.abs((a! / (Math.PI / 4)) - Math.round(a! / (Math.PI / 4)))).toBeLessThan(1e-9);
    sim.clearSeals();
    expect(sealArrow(sim)).toBeNull();
    expect(hudFromRun(r, sim).objective).toEqual({ text: 'The way is open', open: true });
  });

  it('sameHud spots a change and ignores an identical state', () => {
    const r = run({ gold: 5 });
    const a = hudFromRun(r, null);
    expect(sameHud(a, hudFromRun(r, null))).toBe(true);
    r.gold = 6;
    expect(sameHud(a, hudFromRun(r, null))).toBe(false);
  });
});

describe('menus: status and summary data (DESIGN_BIBLE §17.3)', () => {
  it('the status lists boons with their rules and live state, never the deck order', () => {
    const r = run({ boons: ['hermes', 'zeus'] });
    const s = buildStatus(r, null);
    expect(s.cardsLeft).toBe(r.deck.draw.length);
    expect(s.boons.map((b) => [b.id, b.state])).toEqual([['hermes', ''], ['zeus', 'ready']]);
    expect(s.boons[0]!.rule).toContain('run speed');
    expect(JSON.stringify(s)).not.toContain(r.deck.draw.slice(0, 5).join('","'));
  });

  it('the summary carries real run stats and a seeded epitaph', () => {
    const r = run({ gold: 40, boons: ['fafnir'] });
    r.n = 12;
    r.stats.ticks = 120 * 60;
    r.stats.goldEarned = 210;
    r.stats.kills = 9;
    r.deck.discard.push('RULES', '2C', '5H');
    r.deck.current = '7S';
    const s = buildSummary(r, { won: false, levelTicks: 240 });
    expect(s).toMatchObject({ won: false, n: 12, gold: 40, goldEarned: 210, kills: 9, seconds: 62, seed: 7, boons: ['fafnir'] });
    expect(s.cleared).toEqual(['2C', '5H']);
    expect(s.cause).toBe('Fell on VII ♠');
    expect(buildSummary(r, { won: false }).epitaph).toBe(s.epitaph);
    expect(buildSummary(r, { won: true }).voidCleared).toBe(4);
  });
});

describe('overlay registry (ARCHITECTURE §4.5)', () => {
  const plain = Object.fromEntries(OVERLAY_IDS.map((id) => [id, (() => id) as Overlay])) as Record<OverlayId, Overlay>;

  it('has a plain overlay for every id; a pack overrides by id, logged', () => {
    const logs: string[] = [];
    const r = createOverlayRegistry(plain, (m) => logs.push(m));
    for (const id of OVERLAY_IDS) expect(r.owners()[id]).toBe('core');
    const fancy = (): string => 'fancy';
    r.register({ id: 'uiaudio', overlays: { pause: fancy } } satisfies ViewPack);
    expect(r.get('pause')).toBe(fancy);
    expect(r.owners().pause).toBe('uiaudio');
    expect(logs.join()).toContain("uiaudio overrides 'pause'");
    expect(r.get('nope')).toBeNull();
  });

  it('two packs registering one id is an error', () => {
    const r = createOverlayRegistry(plain);
    r.register({ id: 'bazaar', overlays: { fortune: () => 1 } });
    expect(() => r.register({ id: 'uiaudio', overlays: { fortune: () => 2 } })).toThrow(/both bazaar and uiaudio/);
  });
});

describe('store notify helpers', () => {
  it('keeps at most three toasts', () => {
    store.toasts.value = [];
    for (let i = 0; i < 5; i++) toast(`t${i}`, 10_000);
    expect(store.toasts.value.map((t) => t.text)).toEqual(['t2', 't3', 't4']);
  });
});
