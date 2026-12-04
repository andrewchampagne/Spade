/**
 * `npm run snap -- "<url>" <out.png> [--size 1280x720] [--wait ms] [--eval "<js>"]` (ARCHITECTURE §11): screenshots a
 * running page with the installed Edge and SwiftShader (no GPU needed). Any port: the URL decides; a URL starting with
 * `/` or `?` goes to http://127.0.0.1:$SPADE_PORT (default 5190). Waits for `window.__SPADE__.ready` when the page has
 * it, then `--wait` ms (default 500) to settle, then each `--eval` in order (awaited; a result is printed), then the
 * shot. Prints page and console errors; exits 1 on an uncaught page error or a failed eval (the PNG is still written).
 * Open the PNG (hard rule 4).
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium, type Page } from '@playwright/test';

const USAGE = 'usage: npm run snap -- "<url>" <out.png> [--size 1280x720] [--wait ms] [--eval "<js>"]…';

function fail(msg: string): never {
  console.error(`snap: ${msg}`);
  process.exit(2);
}

const positional: string[] = [];
let width = 1280;
let height = 720;
let settle = 500;
const evals: string[] = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]!;
  if (a === '--size') {
    const m = /^(\d+)x(\d+)$/.exec(argv[++i] ?? '') ?? fail('--size wants WxH, e.g. 1920x1080');
    width = Number(m[1]);
    height = Number(m[2]);
  } else if (a === '--wait') {
    settle = Number(argv[++i]);
    if (!Number.isFinite(settle) || settle < 0) fail('--wait wants milliseconds');
  } else if (a === '--eval') evals.push(argv[++i] ?? fail('--eval needs a script'));
  else if (a.startsWith('--')) fail(`unknown option ${a}\n${USAGE}`);
  else positional.push(a);
}
if (positional.length !== 2) fail(USAGE);
const out = positional[1]!;
let url = positional[0]!;
if (url.startsWith('/') || url.startsWith('?')) url = `http://127.0.0.1:${Number(process.env['SPADE_PORT']) || 5190}${url.startsWith('?') ? '/' : ''}${url}`;

const firstLine = (e: unknown): string => (e instanceof Error ? e.message.split('\n')[0]! : String(e));

/** Returns the number of errors (page errors and failed evals); throws if the page cannot open. */
async function snap(page: Page): Promise<number> {
  let errors = 0;
  // ARCHITECTURE §11: esbuild-compiled callers can leak `__name(…)` into page code.
  await page.addInitScript('window.__name = (f) => f');
  page.on('pageerror', (e) => {
    errors++;
    console.error(`snap: page error: ${e.message}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(`snap: console error: ${m.text()}`);
  });
  await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
  // The game installs window.__SPADE__ at boot (dev or ?debug); other pages simply don't have it.
  const hasApi = await page.waitForFunction('!!window.__SPADE__', undefined, { timeout: 2_000 }).then(() => true, () => false);
  if (hasApi) await page.evaluate('window.__SPADE__.ready').catch((e: unknown) => console.error(`snap: __SPADE__.ready: ${firstLine(e)}`));
  if (settle) await page.waitForTimeout(settle);
  for (const js of evals) {
    try {
      const r: unknown = await page.evaluate(js);
      if (r !== undefined) console.log(`snap: eval → ${JSON.stringify(r)}`);
    } catch (e) {
      errors++;
      console.error(`snap: eval failed: ${firstLine(e)}`);
    }
  }
  if (evals.length) await page.waitForTimeout(50); // a few frames after the evals
  mkdirSync(dirname(out) || '.', { recursive: true });
  await page.screenshot({ path: out });
  console.log(`snap: ${out} (${width}×${height}) from ${url}${hasApi ? '' : ' (no __SPADE__)'}${errors ? `; ${errors} error(s)` : ''}`);
  return errors;
}

const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let code = 0;
try {
  code = (await snap(await browser.newPage({ viewport: { width, height } }))) ? 1 : 0;
} catch (e) {
  console.error(`snap: ${firstLine(e)} (is the dev server up on that port?)`);
  code = 2;
} finally {
  await browser.close();
}
process.exit(code);
