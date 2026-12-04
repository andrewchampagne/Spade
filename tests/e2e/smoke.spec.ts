/**
 * The Phase 2 smoke (ARCHITECTURE §11): boot → table; `?card=4C` → level; `clearLevel()` + the exit → clear.
 * Runs on `SPADE_PORT` (default 5190) through `playwright.config.ts`; drives the game through `window.__SPADE__`.
 * The flow steps (shuffle → draw → dive → discard → next card) land with P2-T12 and are `fixme` until then.
 */
import { expect, test, type Page } from '@playwright/test';
import type { SpadeDebugApi } from '../../src/debug/api.ts';
import { NOOK_W } from '../../src/sim/level/build.ts';
import { interiorTiles, levelTiles } from '../../src/sim/level/size.ts';

/** The parts of `__SPADE__.state()` the smoke reads (src/main.ts). */
interface Snapshot {
  flow: string;
  mode: 'table' | 'level';
  ticks: number;
  level: null | { card: string; result: null | 'clear' | 'dead'; sealsLeft: number; exitOpen: boolean; player: { x: number; feet: number } };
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

test('boots to the table with no page errors', async ({ page }) => {
  const errors = await open(page, '');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(10); // the loop runs
  const s = await state(page);
  expect(s.mode).toBe('table');
  expect(s.flow).toBe('TABLE_IDLE');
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

  // The exit is the bottom-right nook (ARCHITECTURE §5.3); teleport takes interior tiles, feet on the floor.
  const { w: iw, h: ih } = interiorTiles(levelTiles('number', 4));
  const intoExit = async (): Promise<void> => {
    await page.evaluate(([x, y]) => window.__SPADE__!.teleport(x, y), [iw - NOOK_W / 2, ih] as const);
    await page.waitForTimeout(300);
  };

  // Seals standing: the exit stays shut.
  await intoExit();
  const s1 = await state(page);
  expect(s1.level?.exitOpen).toBe(false);
  expect(s1.level?.result).toBeNull();

  await page.evaluate(() => window.__SPADE__!.clearLevel());
  const s2 = await state(page);
  expect(s2.level?.sealsLeft).toBe(0);
  expect(s2.level?.exitOpen).toBe(true);

  await intoExit();
  await expect.poll(async () => (await state(page)).level?.result).toBe('clear');
  expect(errors).toEqual([]);
});

// P2-T12: the flow. Fill these in when the table and the flow handlers land.
test.fixme('flow: shuffle → squared → first draw → reveal → dive', async ({ page }) => {
  // P2-T12: drive the table (drag-shuffle or a debug hook), then expect flow AWAIT_FIRST_DRAW → REVEAL → DIVE_IN → LEVEL_PLAY.
  await open(page, '');
  await expect.poll(async () => (await state(page)).flow).toBe('LEVEL_PLAY');
});

test.fixme('flow: clearLevel() → exit → pull-out → discard → the next card', async ({ page }) => {
  // P2-T12: from LEVEL_PLAY, clear and reach the exit; expect LEVEL_CLEAR → PULL_OUT → DISCARD → AUTO_REVEAL → REVEAL,
  // the cleared card on the discard pile and the next card (run.top[0] before the clear) revealed.
  await open(page, 'skipShuffle');
  await expect.poll(async () => (await state(page)).flow).toBe('REVEAL');
});
