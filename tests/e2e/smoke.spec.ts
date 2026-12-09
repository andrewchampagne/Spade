/**
 * The Phase 2 smoke (ARCHITECTURE §11): boot → table; `?card=4C` → level; the flow (P2-T12): shuffle → draw →
 * reveal → dive → `clearLevel()` + W in the exit (+ the reward) → pull-out → discard → the next card; death → summary → table; the
 * Void stub. Runs on `SPADE_PORT` (default 5190) through `playwright.config.ts`; drives the game through
 * `window.__SPADE__`.
 */
import { expect, test, type Page } from '@playwright/test';
import type { SpadeDebugApi } from '../../src/debug/api.ts';

/** The parts of `__SPADE__.state()` the smoke reads (src/main.ts). */
interface Snapshot {
  flow: string;
  mode: 'table' | 'level';
  ticks: number;
  overlay: string | null;
  deck: { draw: number; top: string[]; discard: string[]; current: string | null };
  run: null | { n: number; voidOrder: string[]; voidIndex: number; levelsCleared: number };
  level: null | {
    card: string; result: null | 'clear' | 'dead'; sealsLeft: number; exitOpen: boolean; atExit: boolean;
    exitAt: { x: number; y: number }; player: { x: number; feet: number }; camera: { zoom: number };
  };
}

/** Console noise that is not the game's fault (SwiftShader driver chatter). */
const NOISE = [/GL Driver/i, /GPU stall/i, /\[vite\]/];

/** Opens a page with `?debug`, collects page and console errors, and waits for boot. */
async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !NOISE.some((re) => re.test(m.text()))) errors.push(`console: ${m.text()}`);
  });
  await page.goto(`/?debug&seed=1${query ? `&${query}` : ''}`);
  await page.waitForFunction(() => window.__SPADE__ !== undefined);
  await page.evaluate(() => (window.__SPADE__ as SpadeDebugApi).ready);
  return errors;
}

const state = (page: Page): Promise<Snapshot> => page.evaluate(() => window.__SPADE__!.state() as Snapshot);
/** Runs `fn(window.__SPADE__)` in the page (passed as source, so no bundler helpers leak in). */
const api = <T>(page: Page, fn: (a: SpadeDebugApi) => T): Promise<T> => page.evaluate(`(${fn.toString()})(window.__SPADE__)`) as Promise<T>;

/** Waits for a flow state; a holo card's Prism Reel on the way is closed with Space, an exit reward taken with Enter. */
async function reach(page: Page, flow: string, timeout = 30_000): Promise<Snapshot> {
  const end = Date.now() + timeout;
  for (;;) {
    const s = await state(page);
    if (s.flow === flow) return s;
    if (s.flow === 'PRISM_REEL' && s.overlay === 'prism-reel') await page.keyboard.press('Space');
    // The reward ignores keys for its first 350 ms (a mashed key never picks by accident): keep pressing until it closes.
    if (s.flow === 'LEVEL_CLEAR' && s.overlay === 'reward') await page.keyboard.press('Enter');
    if (Date.now() > end) throw new Error(`flow stuck in ${s.flow}, waiting for ${flow}`);
    await page.waitForTimeout(100);
  }
}

/** In LEVEL_PLAY: kills every enemy, breaks every seal, stands in the open exit and presses W (the user, 2026-12-09). */
async function clearHere(page: Page): Promise<void> {
  await api(page, (a) => a.clearLevel());
  // A boss arena opens its exit at the end of the boss's defeat (a short slow-mo), not on the same tick.
  await expect.poll(async () => (await state(page)).level?.exitOpen, { timeout: 10_000 }).toBe(true);
  const s = await state(page);
  const at = s.level!.exitAt;
  await page.evaluate(([x, y]) => window.__SPADE__!.teleport(x, y), [at.x, at.y] as const);
  await expect.poll(async () => (await state(page)).level?.atExit, { timeout: 5_000 }).toBe(true);
  await page.keyboard.press('KeyW');
}

test('boots to the table with no page errors', async ({ page }) => {
  const errors = await open(page, '');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(10); // the loop runs
  const s = await state(page);
  expect(s.mode).toBe('table');
  expect(s.flow).toBe('TABLE_IDLE');
  expect(s.run).toBeNull(); // the run starts at the first draw
  expect(errors).toEqual([]);
});

test('?card=4C loads the level; clearLevel() then the exit clears it', async ({ page }) => {
  const errors = await open(page, 'card=4C');
  const s0 = await state(page);
  expect(s0.mode).toBe('level');
  expect(s0.flow).toBe('LEVEL_PLAY');
  expect(s0.level?.card).toBe('4C');
  expect(s0.level?.sealsLeft).toBeGreaterThan(0);
  expect(s0.level?.result).toBeNull();

  // Seals standing: the exit stays shut.
  const at = s0.level!.exitAt;
  await page.evaluate(([x, y]) => window.__SPADE__!.teleport(x, y), [at.x, at.y] as const);
  await page.waitForTimeout(300);
  const s1 = await state(page);
  expect(s1.level?.exitOpen).toBe(false);
  expect(s1.level?.result).toBeNull();

  // Open, standing in it is not enough: W leaves, and the ♣ gate offers its spoils before the pull-out.
  await api(page, (a) => a.clearLevel());
  await expect.poll(async () => (await state(page)).level?.exitOpen, { timeout: 10_000 }).toBe(true);
  await page.evaluate(([x, y]) => window.__SPADE__!.teleport(x, y), [at.x, at.y] as const);
  await page.waitForTimeout(300);
  expect((await state(page)).level?.result).toBeNull();
  await clearHere(page);
  const cleared = await reach(page, 'LEVEL_CLEAR');
  await expect.poll(async () => (await state(page)).overlay).toBe('reward');
  expect(cleared.level?.result).toBe('clear');
  expect(cleared.run?.levelsCleared).toBe(0); // the tally waits for the pick
  // Take it (keys are ignored for its first 350 ms); the tally then counts the level. `?card` passes PULL_OUT in a tick.
  await expect.poll(async () => {
    const s = await state(page);
    if (s.overlay === 'reward') await page.keyboard.press('Enter');
    return s.run?.levelsCleared;
  }, { timeout: 10_000 }).toBe(1);
  expect(errors).toEqual([]);
});

test('flow: riffle → draw → reveal → dive → play → clear → pull-out → discard → the next card', async ({ page }) => {
  const errors = await open(page, '');
  await api(page, (a) => a.table!.riffle());
  await reach(page, 'SQUARED');
  await api(page, (a) => a.table!.draw());
  await reach(page, 'AWAIT_FIRST_DRAW');
  // A fresh profile: RULES floats onto the deck first (DESIGN_BIBLE §4.4); then the top card is drawn.
  await expect.poll(() => api(page, (a) => a.table!.drawTop()), { timeout: 10_000 }).not.toBeNull();
  const first = await reach(page, 'REVEAL');
  expect(first.deck.current).toBe('RULES');
  await reach(page, 'DIVE_IN');
  const play = await reach(page, 'LEVEL_PLAY');
  expect(play.mode).toBe('level');
  expect(play.level?.card).toBe('RULES');
  expect(play.level?.camera.zoom).toBe(1); // the camera ease ends at zoom 1

  const next = (await state(page)).deck.top[0];
  await clearHere(page);
  await reach(page, 'LEVEL_CLEAR');
  await reach(page, 'PULL_OUT');
  expect((await state(page)).mode).toBe('table');
  await reach(page, 'DISCARD');
  await reach(page, 'AUTO_REVEAL');
  const second = await reach(page, 'REVEAL');
  expect(second.deck.discard).toEqual(['RULES']);
  expect(second.deck.current).toBe(next);
  expect(second.run?.n).toBe(1); // RULES does not count toward n
  const lv = await reach(page, 'LEVEL_PLAY');
  expect(lv.level?.card).toBe(next);
  expect(errors).toEqual([]);
});

test('flow: death → summary → continue → the cards gather → a new run on the table', async ({ page }) => {
  const errors = await open(page, 'skipShuffle');
  await reach(page, 'LEVEL_PLAY', 40_000);
  await api(page, (a) => a.kill());
  await reach(page, 'DEATH');
  const sum = await reach(page, 'SUMMARY');
  expect(sum.overlay).toBe('summary');
  await page.waitForTimeout(400); // the overlay mounts its keys a frame later
  await page.keyboard.press('Space');
  const back = await reach(page, 'AWAIT_FIRST_DRAW', 20_000); // ?skipShuffle: squared, drawing at once
  expect(back.mode).toBe('table');
  expect(back.overlay).toBeNull();
  expect(back.deck.discard).toEqual([]);
  expect(errors).toEqual([]);
});

test('flow: the empty deck deals the Void stub; four arenas, then the Dealer falls', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await open(page, 'skipShuffle');
  await reach(page, 'LEVEL_PLAY', 40_000);
  await api(page, (a) => a.table!.thin(0)); // this card is the last one
  for (let k = 0; k < 5; k++) {
    await clearHere(page);
    await reach(page, 'PULL_OUT');
    if (k === 0) {
      await reach(page, 'VOID_TRANSITION');
      const s = await reach(page, 'VOID_REVEAL');
      expect(s.run?.voidOrder).toHaveLength(4);
      expect(s.run?.voidOrder[3]).toBe('GOD');
    }
    if (k === 4) break;
    const s = await reach(page, 'LEVEL_PLAY', 40_000);
    expect(s.level?.card).toBe((await state(page)).run?.voidOrder[k]);
  }
  await reach(page, 'VICTORY');
  const sum = await reach(page, 'SUMMARY');
  expect(sum.overlay).toBe('summary');
  expect(errors).toEqual([]);
});
