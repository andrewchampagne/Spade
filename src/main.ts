/**
 * Boot (ARCHITECTURE §3, §7): the canvas stack (three → Phaser → #ui), the fixed 120 Hz loop, input,
 * the Preact root, URL flags, `window.__SPADE__` and the flow FSM. One world simulates at a time.
 */
import '@fontsource/jacquarda-bastarda-9/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/silkscreen/400.css';
import { Input } from './core/input.ts';
import { FixedLoop } from './core/loop.ts';
import { seedFromEntropy } from './core/rng.ts';
import { attachScaler } from './core/scaler.ts';
import { installDebugApi } from './debug/api.ts';
import { flags } from './debug/flags.ts';
import { Flow } from './game/flow.ts';
import { bootPhaser, type LevelView } from './phaser/game.ts';
import { createTablePlaceholder } from './table/placeholder.ts';
import { mountUi, scaleUi } from './ui/root.tsx';
import { store } from './ui/store.ts';

type Mode = 'table' | 'level';

async function boot(): Promise<void> {
  const stage = document.getElementById('stage');
  const uiRoot = document.getElementById('ui');
  if (!stage || !uiRoot) throw new Error('#stage or #ui missing from index.html');

  const { api, resolveReady } = installDebugApi(flags);
  const seed = flags.seed ?? seedFromEntropy(crypto.getRandomValues(new Uint32Array(1))[0]!);
  let scale = 1;
  attachScaler(stage, (s) => {
    scale = s;
    scaleUi(uiRoot, s);
  });
  mountUi(uiRoot);

  await document.fonts.ready;
  const table = createTablePlaceholder(stage, uiRoot);
  const view: LevelView = await bootPhaser(stage, uiRoot);

  const input = new Input();
  input.attach(stage);
  const flow = new Flow((m) => console.info(m));

  let mode: Mode = 'table';
  let stepped = true; // false if Phaser could not be stepped (fallback: its own RAF, logged)
  const setMode = (m: Mode): void => {
    mode = m;
    table.canvas.style.visibility = m === 'table' ? 'visible' : 'hidden';
    view.canvas.style.visibility = m === 'level' ? 'visible' : 'hidden';
  };

  /** ARCHITECTURE §3: verify that a slept Phaser loop advances one frame per `game.step()`. */
  const verifyStepped = (): void => {
    view.step(performance.now(), 1000 / 60); // processes the queued scene start
    const before = view.stubUpdates();
    view.step(performance.now(), 1000 / 60);
    const ok = !view.game.loop.running && view.stubUpdates() === before + 1;
    if (ok) {
      console.info('[phaser] asleep and stepped by FixedLoop: OK');
    } else {
      stepped = false;
      view.game.loop.wake();
      console.warn('[phaser] game.step() did not advance a slept loop: fallback to Phaser RAF (log a decision)');
    }
  };

  let debugOn = flags.debug;
  let lastDebug = 0;

  const loop = new FixedLoop({
    tick: () => {
      input.sample();
      flow.tick();
    },
    render: (_alpha, realDt, nowMs) => {
      if (mode === 'table') table.render();
      else if (stepped) view.step(nowMs, realDt * 1000);
      if (debugOn && nowMs - lastDebug > 250) {
        lastDebug = nowMs;
        store.debug.value = { tick: loop.ticks, tps: loop.tps, fps: loop.fps, mode, scale, note: flags.card ? `card ${flags.card}` : '' };
      }
    },
  });

  if (import.meta.env.DEV) {
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'F3') return;
      e.preventDefault();
      debugOn = !debugOn;
      if (!debugOn) store.debug.value = null;
    });
  }

  api.seed = () => seed;
  api.step = (n) => loop.step(n);
  api.state = () => ({ flow: flow.current, mode, ticks: loop.ticks, tps: loop.tps, fps: loop.fps, seed, card: flags.card, phaserStepped: stepped, phaserUpdates: view.stubUpdates() });

  if (flags.card) {
    // Skip the table (ARCHITECTURE §10): straight into the level. P2-T12 replaces this with the real dive.
    flow.go('DIVE_IN');
    setMode('level');
    view.showStub(flags.card);
    verifyStepped();
    flow.go('LEVEL_PLAY');
  } else {
    setMode('table');
    flow.go('TABLE_IDLE');
    store.prompt.value = { caption: 'Shuffle the deck.', buttons: [] };
  }

  loop.start();
  resolveReady();
}

boot().catch((e: unknown) => {
  console.error(e);
  const ui = document.getElementById('ui');
  if (ui) ui.textContent = `SPADE failed to start: ${e instanceof Error ? e.message : String(e)}`;
});
