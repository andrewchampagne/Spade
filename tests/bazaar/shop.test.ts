/**
 * P3-BZ-T01: Motley's tent. One layout for JK1, JK2 and Loki's Jokers in three biomes; Motley harmless, his masks
 * follow the gold against the nearest offer, his barks (8–12), the stage dressing events; the Fortune's reels land
 * on the result at 1.6 / 2.2 / 2.8 s and the tease; the cues register beside core's.
 */
import { describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { BARK_LINES, BARKS, motley, moodFor, offers, type MotleyState } from '../../src/content/bazaar/shop/motley.ts';
import { SPOTS, TENT_GRID, WARE_ORDER } from '../../src/content/bazaar/shop/layout.ts';
import { FORTUNE, fortuneStrips, reelOffset, teaseFor } from '../../src/content/bazaar/reels.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { Actor, BoonId, HitInfo } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { newRun } from '../../src/sim/run.ts';
import { buyWare, openShop, pullFortune } from '../../src/sim/shop.ts';
import { fakeContext } from '../helpers/actor.ts';

const reg = createRegistry([core, bazaar]);

function spawn(variant: 'red' | 'black' | 'loki', gold: number, at = { x: 5, y: 19 }) {
  const streams = new RngStreams(7);
  const run = newRun(7, streams, {});
  run.gold = gold;
  openShop(run, streams);
  const { ctx, player, log } = fakeContext({ run, player: { x: at.x + FRAME, y: at.y + FRAME } });
  const def = motley(variant);
  const self = { uid: 1, defId: def.id, x: SPOTS.motley.x + FRAME + 0.5, y: SPOTS.motley.y + FRAME + 1, vx: 0, vy: 0, gravity: 1, collides: true, facing: -1, hp: def.hp, maxHp: def.hp, onGround: true, anim: 'idle', stun: 0, dead: false, state: undefined as unknown as MotleyState } as Actor<MotleyState>;
  self.state = def.brain.init(self, ctx);
  const tick = (n = 1): void => {
    for (let i = 0; i < n; i++) def.brain.tick(self, ctx);
  };
  return { run, streams, ctx, player, log, self, def, tick };
}

describe('the tent', () => {
  it('registers one layout three times: JK1 red, JK2 black, Loki\'s jokers through JK*', () => {
    expect(reg.level('JK1').biome).toBe('bazaar-red');
    expect(reg.level('JK2').biome).toBe('bazaar-black');
    expect(reg.level('JKL1').biome).toBe('bazaar-loki');
    expect(reg.level('JKL3').grid).toBe(TENT_GRID);
    for (const v of ['red', 'black', 'loki']) expect(reg.biome(`bazaar-${v}`)?.id).toBe(`bazaar-${v}`);
  });

  it('builds as a 54×38 card: 5 ware pedestals in order, the altar pair, the Fortune, Motley, no seals', () => {
    const lvl = buildLevel(reg.level('JK1'), parseCard('JK1'));
    expect([lvl.w, lvl.h]).toEqual([54, 38]);
    const peds = lvl.entities.filter((e) => e.id === 'pedestal');
    expect(peds.map((e) => e.props['ware'] ?? `altar${String(e.props['altar'])}`)).toEqual([...WARE_ORDER, 'altar1', 'altar2']);
    expect(lvl.entities.filter((e) => e.id === 'fortune')).toHaveLength(1);
    expect(lvl.entities.filter((e) => e.id === 'motley-red')).toHaveLength(1);
    expect(lvl.entities.filter((e) => e.id === 'seal')).toHaveLength(0);
  });
});

describe('Motley', () => {
  it('is harmless: a hazard with no contact damage, no gold, no threat; a hit takes nothing and gets a bark', () => {
    const m = spawn('red', 0);
    expect(m.def).toMatchObject({ role: 'hazard', contactDamage: 0, gold: 0, threat: 0 });
    m.tick(400);
    const hit: HitInfo = { damage: 10, source: 'melee', fromX: 0, crit: false, stagger: false, breaksShield: false };
    expect(m.def.brain.onHit!(m.self, hit, m.ctx)).toBe(0);
    const says = m.log.events.filter((e) => e.kind === 'say').map((e) => (e as { text: string }).text);
    expect(BARKS.struck).toContain(says[says.length - 1]);
    m.tick();
    expect(m.self.anim).toBe('struck');
  });

  it('has 8–12 bark lines, the bible\'s own among them', () => {
    expect(BARK_LINES.length).toBeGreaterThanOrEqual(8);
    expect(BARK_LINES.length).toBeLessThanOrEqual(12);
    expect(BARK_LINES).toContain('Sold! No refunds, no regrets.');
    expect(BARK_LINES).toContain('Death is a debt. I sell extensions.');
  });

  it('wears comedy when Nil can pay for the nearest offer, tragedy when not, and swivels between them', () => {
    const m = spawn('black', 40, SPOTS.wares[0]!); // by the Heart Tonic (45)
    expect(moodFor(m.run, m.player.x, m.player.y)).toBe('tragedy');
    m.tick(30);
    expect(m.self.anim).toBe('tragedy');
    m.run.gold = 45;
    m.tick();
    expect(m.self.anim).toBe('unswivel');
    m.tick(30);
    expect(m.self.anim).toBe('idle');
  });

  it('dresses the stage on its first tick and marks an offer gone when it sells out', () => {
    const m = spawn('loki', 500);
    m.tick();
    expect(m.log.events.find((e) => e.kind === 'vfx' && e.id === 'bazaar.dress')).toMatchObject({ dir: 3 });
    const offered = m.log.events.filter((e) => e.kind === 'vfx' && e.id.startsWith('bazaar.offer'));
    expect(offered).toHaveLength(8);
    expect(buyWare(m.run, 'death-defiance')).toBe('ok');
    m.log.events.length = 0;
    m.tick();
    const s = SPOTS.wares[4]!;
    expect(m.log.events).toContainEqual({ kind: 'vfx', id: 'bazaar.gone', x: s.x + FRAME, y: s.y + FRAME });
    expect(m.log.events.some((e) => e.kind === 'say' && e.text === BARKS.defiance)).toBe(true);
  });

  it('calls the Fortune: the jackpot or the dud line after the pull', () => {
    const m = spawn('red', 1000);
    m.tick();
    const r = pullFortune(m.run, m.streams);
    expect(r.ok).toBe(true);
    m.tick(40);
    const line = r.ok && r.jackpot ? BARKS.jackpot : BARKS.dud;
    expect(m.log.events.some((e) => e.kind === 'say' && e.text === line)).toBe(true);
    expect(offers(m.run)[7]!.open).toBe(false);
  });
});

describe("Fool's Fortune reels", () => {
  it('every reel lands on the result at its stop (1.6, 2.2, 2.8 s)', () => {
    const strips = fortuneStrips('zeus', null);
    expect(FORTUNE.stops).toEqual([1.6, 2.2, 2.8]);
    strips.forEach((s, i) => {
      expect(s[s.length - 2]).toBe('zeus');
      expect(reelOffset(i, FORTUNE.stops[i]!, s.length, false)).toBeCloseTo(s.length - 2, 6);
      expect(reelOffset(i, FORTUNE.stops[i]! * 0.5, s.length, false)).toBeLessThan(s.length - 2);
    });
  });

  it('a dud teases: reel 3 rests on the priciest boon, then slips onto the result by 2.8 s', () => {
    const owned: BoonId[] = ['hermes'];
    const tease = teaseFor('hermes', owned);
    expect(tease).toBe('ra');
    const s = fortuneStrips('hermes', tease)[2]!;
    const target = s.length - 2;
    expect(s[target - 1]).toBe('ra');
    expect(reelOffset(2, (FORTUNE.hold + FORTUNE.slip) / 2, s.length, true)).toBe(target - 1);
    expect(reelOffset(2, FORTUNE.done, s.length, true)).toBeCloseTo(target, 6);
    expect(teaseFor('ra', ['ra'])).toBeNull();
  });
});

describe('cues', () => {
  it('registers shop.*, reel.*, weapon.{hammer,shotgun,cards,staff}.* and sanctum cues (and the fountain.* overrides) beside core without clashing', () => {
    const ids = bazaar.cues!.map((c) => c.id);
    for (const id of ids) expect(/^(shop|reel|sanctum|weapon\.(hammer|shotgun|cards|staff))\.|^fountain\.(gulp|sip)$/.test(id)).toBe(true);
    for (const id of ['shop.motley', 'reel.tick', 'reel.stop', 'reel.tease', 'reel.jackpot', 'reel.dud']) expect(reg.cue(id)).toBeDefined();
  });
});
