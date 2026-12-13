/**
 * Boot (ARCHITECTURE §3, §7): the canvas stack (three → Phaser → #ui), the fixed 120 Hz loop, input,
 * the Preact root, URL flags, `window.__SPADE__` and the flow FSM. One world simulates at a time:
 * `table` (three renders) or `level` (the level sim ticks, Phaser renders). The table's states are
 * `game/tableFlow.ts`, the run's `game/runFlow.ts`.
 */
import '@fontsource/jacquarda-bastarda-9/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/silkscreen/400.css';
import { effect } from '@preact/signals';
import { audio } from './audio/api.ts';
import { installAudioEngine } from './audio/engine.ts';
import { GamepadBridge } from './core/gamepad.ts';
import { rumble } from './core/haptics.ts';
import { Input } from './core/input.ts';
import { FixedLoop } from './core/loop.ts';
import { seedFromEntropy } from './core/rng.ts';
import { attachScaler } from './core/scaler.ts';
import { LocalSaveStore } from './core/saveLocal.ts';
import { installDebugApi } from './debug/api.ts';
import { flags } from './debug/flags.ts';
import { Flow } from './game/flow.ts';
import { syncHud } from './game/hud.ts';
import { installMenus } from './game/menus.ts';
import { RunFlow, type Mode } from './game/runFlow.ts';
import { wireTableFlow, type RunCtx } from './game/tableFlow.ts';
import { bootPhaser, type LevelView } from './phaser/game.ts';
import type { CardId, WeaponId } from './schema/index.ts';
import { isBoonId } from './sim/boons.ts';
import { isCardId } from './sim/cards.ts';
import { newDeck } from './sim/deck/deck.ts';
import { newRun, runStreams } from './sim/run.ts';
import { MemorySaveStore, newProfile } from './sim/save.ts';
import { grantBoon } from './sim/shop.ts';
import { createTable } from './table/index.ts';
import { mountUi, scaleUi } from './ui/root.tsx';
import { store } from './ui/store.ts';

async function boot(): Promise<void> {
  const stage = document.getElementById('stage');
  const uiRoot = document.getElementById('ui');
  if (!stage || !uiRoot) throw new Error('#stage or #ui missing from index.html');

  installAudioEngine();
  if (flags.sounds) {
    (await import('./debug/soundBoard.tsx')).mountSoundBoard();
    return;
  }
  const { api, resolveReady } = installDebugApi(flags);
  const seed0 = flags.seed ?? seedFromEntropy(crypto.getRandomValues(new Uint32Array(1))[0]!);
  // The deck exists from boot (shuffling is free); the run starts at the first draw (DESIGN_BIBLE §4.1).
  const streams0 = runStreams(seed0);
  const ctx: RunCtx = { seed: seed0, streams: streams0, deck: newDeck(streams0), run: null };
  const weapons: readonly WeaponId[] = ['edge', 'hammer', 'shotgun', 'staff', 'cards'];
  const weapon = weapons.find((w) => w === flags.weapon);
  if (flags.weapon && !weapon) console.warn(`[flags] ?weapon=${flags.weapon} is not a weapon; ignored`);
  let scale = 1;
  attachScaler(stage, (s) => {
    scale = s;
    scaleUi(uiRoot, s);
  });
  mountUi(uiRoot);

  await document.fonts.ready;
  const table = await createTable(stage, uiRoot);
  const view: LevelView = await bootPhaser(stage, uiRoot);

  const input = new Input();
  input.attach(stage);
  const flow = new Flow((m) => console.info(m));
  const saves = flags.save === 'local' ? new LocalSaveStore() : new MemorySaveStore();
  const profile = (flags.fresh ? null : await saves.load()) ?? newProfile();
  if (flags.hair) profile.settings = { ...profile.settings, hair: true };
  const saveProfile = (): void => void saves.save(profile).catch((e: unknown) => console.warn('[save] failed', e));
  // The saved settings (volumes, shake, reduced motion, fullscreen, Nil's hair) load at boot and are saved as they change.
  store.settings.value = { ...store.settings.value, ...profile.settings };
  let settingsReady = false;
  effect(() => {
    profile.settings = { ...store.settings.value };
    if (settingsReady) saveProfile();
  });
  settingsReady = true;

  /** The run, built around the shuffled deck at the first draw; the debug flags apply to every run. */
  const startRun = (): void => {
    const run = newRun(ctx.seed, ctx.streams, {
      deck: ctx.deck,
      ...(weapon ? { weapon } : {}),
      ...(flags.hearts !== null ? { hearts: flags.hearts } : {}),
      ...(flags.gold !== null ? { gold: flags.gold } : {}),
      ...(flags.tier !== null ? { tier: flags.tier } : {}),
    });
    for (const b of flags.boons) {
      if (isBoonId(b)) grantBoon(run, ctx.streams, b);
      else console.warn(`[flags] ?boons: ${b} is not a boon; ignored`);
    }
    ctx.run = run;
    profile.runs++;
    saveProfile();
  };

  if (flags.card && !isCardId(flags.card)) console.warn(`[flags] ?card=${flags.card} is not a card id; ignored`);
  const direct: CardId | null = flags.card && isCardId(flags.card) ? flags.card
    : flags.void ? (`V-${flags.void.toUpperCase()}` as CardId) : flags.god ? 'GOD' : null;
  const tableFlow = wireTableFlow({
    flow, table, ctx, stage, rules: () => !profile.seenRules, skipShuffle: flags.skipShuffle && !direct,
    startRun: () => {
      startRun();
      return ctx.run!;
    },
  });

  let mode: Mode = 'table';
  let stepped = true; // false if Phaser could not be stepped (fallback: its own RAF, logged)
  const setMode = (m: Mode, both = false): void => {
    mode = m;
    table.canvas.style.visibility = m === 'table' || both ? 'visible' : 'hidden';
    view.canvas.style.visibility = m === 'level' || both ? 'visible' : 'hidden';
  };
  let godMode = flags.god;
  const runFlow = new RunFlow({
    flow, table, view, ctx, tableFlow, flags, setMode, mode: () => mode, scale: () => scale, god: () => godMode,
    startRun, profile, saveProfile,
  });

  // P2-T13: pause (Esc), settings, run status (Tab), abandon → summary → table.
  const menus = installMenus({
    flow, run: () => ctx.run, sim: () => runFlow.sim, levelName: () => runFlow.levelName(),
    canPause: () => mode === 'level' && !!runFlow.sim && !runFlow.sim.result && flow.current === 'LEVEL_PLAY',
    toTable: () => runFlow.toTable(),
  });

  // P3-PX-T04: a standard gamepad presses the keyboard's keys (levels, the table, menus); rumble goes to it, in levels.
  const pad = new GamepadBridge({
    context: () => {
      const o = store.overlay.value;
      if (store.paused.value || (o && o.id !== 'shop.tooltip')) return 'menu';
      return mode === 'table' ? 'table' : 'level';
    },
  });
  pad.attach();
  rumble.attach(() => pad.rumblePads());

  /** ARCHITECTURE §3: verify that a slept Phaser loop advances one frame per `game.step()`. */
  const verifyStepped = (): void => {
    view.render(0, 0, performance.now(), 1000 / 60); // processes the queued scene start
    const before = view.scene.frames;
    view.render(0, 0, performance.now(), 1000 / 60);
    if (!view.game.loop.running && view.scene.frames === before + 1) {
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
    tick: (dt) => {
      pad.poll(performance.now());
      const snap = input.sample();
      menus.input(snap);
      runFlow.tick(snap);
      flow.tick();
      if (mode === 'table') tableFlow.tick(snap, dt);
    },
    render: (alpha, realDt, nowMs) => {
      rumble.scale = store.settings.value.shake;
      rumble.muted = mode !== 'level' || store.paused.value || document.hidden;
      rumble.update();
      runFlow.frameStart(alpha);
      if (mode === 'table') table.render(alpha, realDt);
      else if (stepped) {
        const a = input.snapshot.actions;
        view.render(store.paused.value ? 1 : alpha, a.up.held ? -1 : a.down.held ? 1 : 0, nowMs, realDt * 1000);
      }
      const sim = runFlow.sim;
      syncHud(mode === 'level' ? ctx.run : null, sim);
      if (debugOn && nowMs - lastDebug > 250) {
        lastDebug = nowMs;
        const run = ctx.run;
        const note = sim && run ? `${sim.level.card.id} seals ${sim.state.objective.sealsLeft} hearts ${run.hearts}${sim.result ? ` ${sim.result}` : ''}` : '';
        store.debug.value = { tick: loop.ticks, tps: loop.tps, fps: loop.fps, mode, scale, note };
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

  api.seed = () => ctx.seed;
  api.gold = (n) => {
    if (ctx.run) ctx.run.gold = Math.max(0, Math.round(n));
  };
  api.step = (n) => loop.step(n);
  api.freeze = (on) => {
    loop.paused = on; // frame-exact snaps: step(n) still advances
  };
  api.teleport = (x, y) => runFlow.sim?.teleport(x, y);
  api.setWeapon = (id) => {
    if (ctx.run) ctx.run.weapon = id as typeof ctx.run.weapon; // from the next level (P2-T06)
  };
  api.dummy = (dx = 2) => {
    const sim = runFlow.sim;
    const p = sim?.state.player;
    if (sim && p) sim.spawnDummy((p.x + p.w / 2) / 32 - 2 + dx * p.facing, (p.y + p.h) / 32 - 2);
  };
  // Debug clear: every enemy dies (a boss goes to its defeat, which opens its exit) and every seal breaks.
  api.clearLevel = () => {
    runFlow.sim?.killAll();
    runFlow.sim?.clearSeals();
  };
  // P2-T07: spawn an enemy or boss by id `dx` tiles in front of Nil (unregistered ids play as placeholders / the test boss).
  api.spawn = (id, dx = 4) => {
    const s = runFlow.sim;
    const p = s?.state.player;
    return s && p ? (s.spawn(id, (p.x + p.w / 2) / 32 - 2 + dx * p.facing, (p.y + p.h) / 32 - 2)?.uid ?? null) : null;
  };
  api.killAll = () => runFlow.sim?.killAll();
  api.vfx = (id, dx, dy, dir) => (mode === 'level' && runFlow.sim ? view.scene.debugVfx(id, dx, dy, dir) : null);
  // P2-T10: grants a boon now (on-buy effects run; the level's movement mods refresh).
  api.giveBoon = (id) => {
    const b = id.trim().toLowerCase();
    if (!ctx.run || !isBoonId(b)) return console.warn(`[__SPADE__] giveBoon: ${id} is not a boon (or no run)`);
    grantBoon(ctx.run, ctx.streams, b);
    runFlow.sim?.boons.refresh();
  };
  // P2-T10: the Void Bishop's hook, for testing (seals Valkyrie or Zeus, else the dash; returns what it sealed).
  api.excommunicate = (secs = 8) => runFlow.sim?.boons.excommunicate(Math.round(secs * 120)) ?? null;
  // P2-T08: the God's Flip (toggles when `on` is omitted).
  api.flip = (on) => {
    const s = runFlow.sim;
    if (s) s.flipGravity(on ?? s.state.mechanics.gravity > 0);
  };
  api.breakSeal = (i) => runFlow.sim?.objectives.breakSeal(i);
  api.objectives = () => runFlow.sim?.objectives.snapshot() ?? null;
  api.god = (on) => {
    godMode = on;
    runFlow.sim?.setGod(on);
  };
  // The void bar (2026-12-11): fill it (default) or set it, for trying the unleash on X.
  api.rage = (v = 1) => {
    if (!ctx.run) return 0;
    ctx.run.rage = Math.max(0, Math.min(1, v));
    return ctx.run.rage;
  };
  api.hearts = (n) => {
    if (ctx.run) ctx.run.hearts = Math.max(0, Math.min(ctx.run.maxHearts, Math.round(n)));
  };
  api.kill = () => {
    const sim = runFlow.sim;
    if (!sim || !ctx.run) return;
    sim.setGod(false);
    sim.hurt(ctx.run.hearts + 1, sim.state.player.x);
  };
  api.goto = (id) => {
    if (!isCardId(id)) return console.warn(`[__SPADE__] goto: ${id} is not a card id`);
    runFlow.direct(id);
  };
  api.input = (actions) => {
    input.override = actions;
  };
  api.state = () => {
    const sim = runFlow.sim;
    const p = sim?.state.player;
    const run = ctx.run;
    const lv = sim?.level;
    return {
      flow: flow.current, mode, ticks: loop.ticks, tps: loop.tps, fps: loop.fps, seed: ctx.seed, card: direct, phaserStepped: stepped,
      phaserFrames: view.scene.frames, overlay: store.overlay.value?.id ?? null,
      deck: { draw: ctx.deck.draw.length, top: ctx.deck.draw.slice(0, 3), discard: [...ctx.deck.discard], current: ctx.deck.current },
      run: run ? {
        n: run.n, hearts: run.hearts, gold: run.gold, boons: [...run.boons], weapon: run.weapon, top: run.deck.draw.slice(0, 3),
        voidOrder: [...run.voidOrder], voidIndex: run.voidIndex, levelsCleared: run.stats.levelsCleared,
      } : null,
      table: {
        mode: table.scene.mode, stack: table.scene.stack.slice(0, 3), stackSize: table.scene.stack.length, discards: table.scene.discards.length,
        current: tableFlow.current, ...table.scene.perf(),
      },
      level: sim && p && lv ? {
        card: lv.card.id, tick: sim.state.tick, result: sim.result, sealsLeft: sim.state.objective.sealsLeft, exitOpen: sim.state.objective.exitOpen,
        atExit: sim.state.atExit,
        // The exit nook in interior tiles (centre x, feet y), for `teleport` (ARCHITECTURE §5.3).
        exitAt: { x: lv.exit.x - 2 + lv.exit.w / 2, y: lv.exit.y + lv.exit.h - 2 },
        player: { x: (p.x + p.w / 2) / 32 - 2, feet: (p.y + p.h) / 32 - 2, vx: p.vx, vy: p.vy, grounded: p.grounded, facing: p.facing },
        nil: { phase: sim.state.nil.phase, clip: sim.state.nil.clip, frame: sim.state.nil.frame, invulnerable: sim.state.nil.invulnerable, hitstop: sim.state.hitstop },
        camera: { x: view.scene.cameras.main.scrollX, y: view.scene.cameras.main.scrollY, zoom: view.scene.cameras.main.zoom },
        // P2-T10: the Q/E/R slots, casts and effects in flight; what the dummies and actors took.
        boons: {
          q: sim.boons.slot('q'), e: sim.boons.slot('e'), r: sim.boons.slot('r'), casts: { ...sim.boons.state.casts },
          swords: sim.boons.state.swords.length, bolts: sim.boons.state.bolts.length, ra: sim.boons.state.ra !== null, achilles: sim.boons.state.achilles,
        },
        dummies: sim.state.dummies.map((d) => d.total),
        actors: sim.state.actors.map((a) => ({ uid: a.uid, id: a.defId, hp: a.hp, dying: a.dying })),
      } : null,
    };
  };

  audio.music('table');
  if (direct) {
    // Skip the table (ARCHITECTURE §10): straight into the level.
    runFlow.direct(direct);
    verifyStepped();
  } else {
    setMode('table');
    if (flow.current === 'BOOT') flow.go('TABLE_IDLE');
  }
  api.table = {
    riffle: () => tableFlow.act('riffle'),
    wash: () => tableFlow.act('wash'),
    gather: () => tableFlow.act('gather'),
    draw: () => tableFlow.act('draw'),
    drawTop: () => tableFlow.drawTop(),
    putOnTop: (id) => isCardId(id) && tableFlow.putOnTop(id),
    thin: (keep) => {
      ctx.deck.draw.splice(Math.max(0, Math.round(keep)));
      table.scene.setStack(ctx.deck.draw, table.scene.discards);
    },
  };

  loop.start();
  resolveReady();
}

boot().catch((e: unknown) => {
  console.error(e);
  const ui = document.getElementById('ui');
  if (ui) ui.textContent = `SPADE failed to start: ${e instanceof Error ? e.message : String(e)}`;
});
