/**
 * Boot (ARCHITECTURE §3, §7): the canvas stack (three → Phaser → #ui), the fixed 120 Hz loop, input,
 * the Preact root, URL flags, `window.__SPADE__` and the flow FSM. One world simulates at a time:
 * `table` (three renders) or `level` (the level sim ticks, Phaser renders).
 */
import '@fontsource/jacquarda-bastarda-9/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/silkscreen/400.css';
import { installAudioEngine } from './audio/engine.ts';
import { registry } from './content/packs.ts';
import { Input } from './core/input.ts';
import { FixedLoop } from './core/loop.ts';
import { seedFromEntropy } from './core/rng.ts';
import { attachScaler } from './core/scaler.ts';
import { installDebugApi } from './debug/api.ts';
import { flags } from './debug/flags.ts';
import { Flow } from './game/flow.ts';
import { levelBanner, syncHud } from './game/hud.ts';
import { installMenus } from './game/menus.ts';
import { toPlayerInput } from './game/levelInput.ts';
import { bootPhaser, type LevelView } from './phaser/game.ts';
import { levelLook } from './phaser/levelLook.ts';
import type { CardId, SimEvent, WeaponId } from './schema/index.ts';
import { isBoonId } from './sim/boons.ts';
import { isCardId, parseCard } from './sim/cards.ts';
import { buildLevel } from './sim/level/build.ts';
import { createLevelSim, type LevelSim } from './sim/level/sim.ts';
import { newRun, runStreams } from './sim/run.ts';
import { grantBoon } from './sim/shop.ts';
import { createTable } from './table/index.ts';
import { wireTableFlow } from './game/tableFlow.ts';
import { MemorySaveStore } from './sim/save.ts';
import { LocalSaveStore } from './core/saveLocal.ts';
import { mountUi, scaleUi } from './ui/root.tsx';
import { store } from './ui/store.ts';

type Mode = 'table' | 'level';

async function boot(): Promise<void> {
  const stage = document.getElementById('stage');
  const uiRoot = document.getElementById('ui');
  if (!stage || !uiRoot) throw new Error('#stage or #ui missing from index.html');

  installAudioEngine();
  const { api, resolveReady } = installDebugApi(flags);
  const seed = flags.seed ?? seedFromEntropy(crypto.getRandomValues(new Uint32Array(1))[0]!);
  // The run (P2-T12 starts it at the first draw; for now at boot, so debug flags have something to act on).
  const streams = runStreams(seed);
  const weapons: readonly WeaponId[] = ['edge', 'maul', 'darts', 'rapier'];
  const weapon = weapons.find((w) => w === flags.weapon);
  if (flags.weapon && !weapon) console.warn(`[flags] ?weapon=${flags.weapon} is not a weapon; ignored`);
  const run = newRun(seed, streams, {
    ...(weapon ? { weapon } : {}),
    ...(flags.hearts !== null ? { hearts: flags.hearts } : {}),
    ...(flags.gold !== null ? { gold: flags.gold } : {}),
    ...(flags.tier !== null ? { tier: flags.tier } : {}),
  });
  for (const b of flags.boons) {
    if (isBoonId(b)) grantBoon(run, streams, b);
    else console.warn(`[flags] ?boons: ${b} is not a boon; ignored`);
  }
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
  // The table (P2-T11). A fresh profile (or ?fresh) gets the RULES card at the first draw (DESIGN_BIBLE §4.4).
  const profile = await (flags.save === 'local' ? new LocalSaveStore() : new MemorySaveStore()).load();
  const tableFlow = wireTableFlow({
    flow, table, run, streams, stage, rules: flags.fresh || !profile?.seenRules, skipShuffle: flags.skipShuffle && !flags.card,
  });

  let mode: Mode = 'table';
  let stepped = true; // false if Phaser could not be stepped (fallback: its own RAF, logged)
  let sim: LevelSim | null = null;
  let viewEvents: SimEvent[] = [];
  const setMode = (m: Mode): void => {
    mode = m;
    table.canvas.style.visibility = m === 'table' ? 'visible' : 'hidden';
    view.canvas.style.visibility = m === 'level' ? 'visible' : 'hidden';
  };
  // P2-T13: pause (Esc), settings, run status (Tab), abandon → summary → table.
  const menus = installMenus({
    flow, run: () => run, sim: () => sim, levelName: () => sim?.level.def.name ?? '',
    canPause: () => mode === 'level' && !!sim && !sim.result,
    toTable: () => {
      sim = null;
      setMode('table');
      flow.go('TABLE_IDLE', true);
      store.prompt.value = { caption: 'Shuffle the deck.', buttons: [] };
    },
  });

  /** Builds a card's level and starts its sim and scene (P2-T12 wraps this in the dive). */
  const playCard = (id: CardId): void => {
    const card = parseCard(id);
    const def = registry.level(id);
    const built = buildLevel(def, card);
    const biomeDef = registry.biome(built.biome);
    sim = createLevelSim(built, run, registry, (seed ^ Math.imul(run.n + 1, 0x9e3779b1)) >>> 0);
    sim.setGod(godMode);
    viewEvents = [];
    const look = levelLook(built.biome, biomeDef);
    view.start({
      sim, biome: built.biome, ...look, overview: flags.overview, hitboxes: flags.hitboxes,
      shake: () => store.settings.value.shake,
      events: () => viewEvents.splice(0, viewEvents.length),
    });
    setMode('level');
    levelBanner(id, def.name);
  };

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
  let godMode = flags.god;
  /** `?card` dev loop until P2-T12's DEATH flow: Nil died → replay the card with full hearts after 1 s. */
  let deadTicks = 0;
  let lastDebug = 0;

  const loop = new FixedLoop({
    tick: (dt) => {
      const snap = input.sample();
      menus.input(snap);
      flow.tick();
      if (mode === 'table') tableFlow.tick(snap, dt);
      if (mode === 'level' && sim && !sim.result && !store.paused.value) {
        const cam = view.scene.cameras?.main;
        sim.step(toPlayerInput(snap, cam?.scrollX ?? 0, cam?.scrollY ?? 0));
        viewEvents.push(...sim.drainEvents());
      } else if (mode === 'level' && sim?.result === 'dead' && flags.card && ++deadTicks >= 120) {
        deadTicks = 0;
        console.info('[level] Nil fell: replaying the card (P2-T12 brings the real DEATH flow)');
        run.hearts = run.maxHearts;
        playCard(flags.card as CardId);
      }
    },
    render: (alpha, realDt, nowMs) => {
      if (mode === 'table') table.render(alpha, realDt);
      else if (stepped) {
        const a = input.snapshot.actions;
        view.render(store.paused.value ? 1 : alpha, a.up.held ? -1 : a.down.held ? 1 : 0, nowMs, realDt * 1000);
      }
      syncHud(mode === 'level' ? run : null, sim);
      if (debugOn && nowMs - lastDebug > 250) {
        lastDebug = nowMs;
        const note = sim ? `${sim.level.card.id} seals ${sim.state.objective.sealsLeft} hearts ${run.hearts}${sim.result ? ` ${sim.result}` : ''}` : '';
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

  api.seed = () => seed;
  api.gold = (n) => {
    run.gold = Math.max(0, Math.round(n));
  };
  api.step = (n) => loop.step(n);
  api.freeze = (on) => {
    loop.paused = on; // frame-exact snaps: step(n) still advances
  };
  api.teleport = (x, y) => sim?.teleport(x, y);
  api.setWeapon = (id) => {
    run.weapon = id as typeof run.weapon; // from the next level (P2-T06)
  };
  api.dummy = (dx = 2) => {
    const p = sim?.state.player;
    if (sim && p) sim.spawnDummy((p.x + p.w / 2) / 32 - 2 + dx * p.facing, (p.y + p.h) / 32 - 2);
  };
  api.clearLevel = () => sim?.clearSeals();
  // P2-T07: spawn an enemy or boss by id `dx` tiles in front of Nil (unregistered ids play as placeholders / the test boss).
  api.spawn = (id, dx = 4) => {
    const p = sim?.state.player;
    return sim && p ? (sim.spawn(id, (p.x + p.w / 2) / 32 - 2 + dx * p.facing, (p.y + p.h) / 32 - 2)?.uid ?? null) : null;
  };
  api.killAll = () => sim?.killAll();
  api.god = (on) => {
    godMode = on;
    sim?.setGod(on);
  };
  api.hearts = (n) => {
    run.hearts = Math.max(0, Math.min(run.maxHearts, Math.round(n)));
  };
  api.input = (actions) => {
    input.override = actions;
  };
  api.state = () => {
    const p = sim?.state.player;
    return {
      flow: flow.current, mode, ticks: loop.ticks, tps: loop.tps, fps: loop.fps, seed, card: flags.card, phaserStepped: stepped,
      phaserFrames: view.scene.frames,
      run: { n: run.n, hearts: run.hearts, gold: run.gold, boons: [...run.boons], weapon: run.weapon, top: run.deck.draw.slice(0, 3) },
      table: {
        mode: table.scene.mode, stack: table.scene.stack.slice(0, 3), stackSize: table.scene.stack.length,
        current: tableFlow.current, ...table.scene.perf(),
      },
      level: sim && p ? {
        card: sim.level.card.id, tick: sim.state.tick, result: sim.result, sealsLeft: sim.state.objective.sealsLeft, exitOpen: sim.state.objective.exitOpen,
        player: { x: (p.x + p.w / 2) / 32 - 2, feet: (p.y + p.h) / 32 - 2, vx: p.vx, vy: p.vy, grounded: p.grounded, facing: p.facing },
        nil: { phase: sim.state.nil.phase, clip: sim.state.nil.clip, frame: sim.state.nil.frame, invulnerable: sim.state.nil.invulnerable, hitstop: sim.state.hitstop },
        camera: { x: view.scene.cameras.main.scrollX, y: view.scene.cameras.main.scrollY },
      } : null,
    };
  };

  if (flags.card) {
    // Skip the table (ARCHITECTURE §10): straight into the level. P2-T12 replaces this with the real dive.
    flow.go('DIVE_IN');
    playCard(flags.card as CardId);
    verifyStepped();
    flow.go('LEVEL_PLAY');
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
  };

  loop.start();
  resolveReady();
}

boot().catch((e: unknown) => {
  console.error(e);
  const ui = document.getElementById('ui');
  if (ui) ui.textContent = `SPADE failed to start: ${e instanceof Error ? e.message : String(e)}`;
});
