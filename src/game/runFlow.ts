/**
 * The run's flow states (ARCHITECTURE §4.1, §6; DESIGN_BIBLE §4): REVEAL → (holo → PRISM_REEL) → DIVE_IN
 * (miniature → portal dive → Bayer dissolve → camera ease, Nil drops in) → LEVEL_PLAY → LEVEL_CLEAR (tally, camera
 * eases out to the whole card) → PULL_OUT (portal reversed; the face keeps the miniature) → DISCARD → AUTO_REVEAL …;
 * the empty deck → VOID_TRANSITION (the stub's 4 face-down cards) → VOID_REVEAL → DIVE_IN … → VICTORY; 0 hearts →
 * DEATH → SUMMARY → gather → TABLE_IDLE. `direct(card)` is `?card` / `goto`: straight into a level.
 * Every timer is in src/sim/tuning.ts (`FLOW`); holding Space runs them ×3 outside levels (§2.2).
 *
 * Seams: the level result is only `sim.result` ('clear' | 'dead'); a boss arena (courts, `V-*`, `GOD`) clears when
 * its boss sets `result = 'clear'` (the test boss and the shared boss state machine: T07/T08, src/sim/level/boss.ts).
 */
import { Matrix4 } from 'three';
import { audio } from '../audio/api.ts';
import { audioRegistry } from '../audio/engine.ts';
import type { InputSnapshot } from '../core/input.ts';
import { hashString } from '../core/rng.ts';
import { registry } from '../content/packs.ts';
import type { Flags } from '../debug/flags.ts';
import { levelLook, type LevelLook } from '../phaser/levelLook.ts';
import type { LevelView } from '../phaser/game.ts';
import type { CardId, Profile, SimEvent, VoidCardId, WeaponId } from '../schema/index.ts';
import { cardLabel, parseCard } from '../sim/cards.ts';
import { discardCurrent, isHolo, newDeck } from '../sim/deck/deck.ts';
import { applyClear } from '../sim/economy.ts';
import { buildLevel, type BuiltLevel } from '../sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../sim/level/sim.ts';
import { spawnRng } from '../sim/level/roll.ts';
import { rollReward, rollTrophy, takeReward, type RewardOffer, type RewardResult } from '../sim/rewards.ts';
import { drawNext, runStreams, startVoid } from '../sim/run.ts';
import { rollPrismReel } from '../sim/shop.ts';
import { FLOW, TICK_HZ } from '../sim/tuning.ts';
import { paintFace } from '../table/faces.ts';
import type { TableView } from '../table/index.ts';
import { hasSequence, playSequence } from '../table/sequences.ts';
import { actions, showBanner, store } from '../ui/store.ts';
import { playSimEvents } from './audioBridge.ts';
import type { Flow } from './flow.ts';
import { toPlayerInput } from './levelInput.ts';
import { buildSummary, WEAPON_NAMES } from './menus.ts';
import { ditherFaces, paintMiniature } from './miniature.ts';
import { revealTitle, type RunCtx, type TableFlow } from './tableFlow.ts';
import { LevelFrame, Portal, setDissolve } from './transition.ts';
import { VoidHand } from './voidHand.ts';
import { InteractUi } from './interactUi.ts';
import { clearLine, rewardData } from './rewardUi.ts';

export type Mode = 'table' | 'level';

export interface RunFlowDeps {
  readonly flow: Flow;
  readonly table: TableView;
  readonly view: LevelView;
  readonly ctx: RunCtx;
  readonly tableFlow: TableFlow;
  readonly flags: Flags;
  /** Sets which world simulates and renders; `both` keeps the table canvas up under the level (the dissolve). */
  setMode(m: Mode, both?: boolean): void;
  readonly mode: () => Mode;
  /** CSS px per grid px (the dissolve's mask size). */
  scale(): number;
  god(): boolean;
  /** Builds a run around `ctx.deck` (flags applied, profile counted). */
  startRun(): void;
  readonly profile: Profile;
  saveProfile(): void;
}

/** The song for a card (DESIGN_BIBLE §16.2); a song no pack registered yet falls back to the ♣ theme. */
export function songFor(id: CardId): string {
  const c = parseCard(id);
  const want =
    c.kind === 'rules' ? 'table'
      : c.kind === 'void' ? 'void'
        : c.kind === 'god' ? 'god'
          : c.kind === 'ace' ? 'fountain'
            : c.kind === 'joker' ? 'shop'
              : c.kind === 'face' ? 'court'
                : `${({ C: 'clubs', S: 'spades', D: 'diamonds', H: 'hearts' } as const)[c.suit!]}.explore`;
  return audioRegistry().song(want) ? want : 'clubs.explore';
}

const isVoidCard = (id: CardId): id is VoidCardId => id === 'GOD' || id.startsWith('V-');

/** What the flow keeps about the level being played. */
interface Prepared {
  readonly card: CardId;
  readonly name: string;
  readonly level: BuiltLevel;
  readonly look: LevelLook;
  readonly face: ImageData | null;
  readonly mini: ImageData;
}

export class RunFlow {
  sim: LevelSim | null = null;
  /** Sim events for the view (LevelScene drains them each frame). */
  private viewEvents: SimEvent[] = [];
  private prepared: Prepared | null = null;
  /** `?card` / `goto`: no table card under the level. */
  private direct_: CardId | null = null;
  /** True while the level sim steps (the camera ease and play). */
  private stepping = false;
  private speed = 1;
  private t = 0;
  private phase = '';
  private revealed = false;
  private holo = false;
  /** The weapon a holo card's Prism Reel swapped away from (rolled in REVEAL, shown in PRISM_REEL). */
  private reelFrom: WeaponId | null = null;
  private first = false;
  private done = false;
  private miniStep = -1;
  private readonly frame = new LevelFrame();
  private readonly portal: Portal;
  private readonly voidHand: VoidHand;
  private readonly mixed = new ImageData(126, 176);
  private won = false;
  /** P2-T08: the interactables' overlays, floaters and shop tooltip. */
  private readonly ui = new InteractUi();
  /** The exit gate's reward waiting for its pick (LEVEL_CLEAR holds its tally until `actions.takeReward`). */
  private offer: RewardOffer | null = null;
  /** Offers still to come after this one (a won court's suit reward waits behind its trophy). */
  private later: RewardOffer[] = [];
  /** What the pick gave, for the "Cleared" banner (a court's trophy apart). */
  private taken: RewardResult | null = null;
  private trophy: RewardResult | null = null;

  constructor(private readonly d: RunFlowDeps) {
    this.portal = new Portal(d.table.scene);
    this.voidHand = new VoidHand(d.table.scene);
    d.table.scene.events.on('revealed', ({ holo }) => {
      this.revealed = true;
      this.holo = holo;
      if (d.flow.current === 'AUTO_REVEAL') d.flow.go('REVEAL');
    });
    this.install();
    actions.takeReward = (i) => this.pickReward(i);
  }

  /** The `reward` overlay's pick: applies it (gems bank into the profile), closes it and runs the clear tally. */
  private pickReward(i: number): void {
    const offer = this.offer;
    if (!offer || this.d.flow.current !== 'LEVEL_CLEAR') return;
    const r = takeReward(this.run, this.d.ctx.streams, offer, i);
    if (r.gems) this.d.profile.gems = (this.d.profile.gems ?? 0) + r.gems;
    if (r.kind === 'trophy') this.trophy = r;
    else this.taken = r;
    audio.play('ui.boon');
    // The next offer (a court's suit reward after its trophy) takes the same overlay; the tally waits for it.
    this.offer = this.later.shift() ?? null;
    if (this.offer) {
      store.overlay.value = { id: 'reward', data: rewardData(this.run, this.offer) };
      return;
    }
    if (store.overlay.value?.id === 'reward') store.overlay.value = null;
    this.tally();
  }

  /** The clear tally (§11.1): gold and heals, the profile saved, the "Cleared" banner (with the reward taken). */
  private tally(): void {
    const p = this.prepared!;
    const run = this.run;
    const tally = applyClear(run, p.card);
    if (parseCard(p.card).kind === 'rules') this.d.profile.seenRules = true;
    this.d.saveProfile();
    showBanner('Cleared', clearLine(this.taken, tally, this.trophy) || undefined, (FLOW.tally / TICK_HZ) * 1000);
  }

  private get run() {
    return this.d.ctx.run!;
  }

  /** The level's display name ("The Ambush"), for the pause line. */
  levelName(): string {
    return this.prepared?.name ?? '';
  }

  // ---------------------------------------------------------------- per tick and per frame

  /** One 120 Hz tick: Space-hold, then the level sim while it steps (input, events → view and audio). */
  tick(snap: InputSnapshot): void {
    // Space-hold ×3 outside play (§2.2): the table, the transitions, the tally and the death/victory beats.
    const f = this.d.flow.current;
    const outside = this.d.mode() === 'table' || f === 'LEVEL_CLEAR' || f === 'DEATH' || f === 'VICTORY';
    this.speed = snap.actions.skip.held && outside ? FLOW.spaceHoldScale : 1;
    const sim = this.sim;
    const cam = this.d.view.scene.cameras?.main;
    this.ui.sync(sim, !!sim && this.stepping && !sim.result && this.d.mode() === 'level', cam ? { x: cam.scrollX, y: cam.scrollY } : undefined);
    if (!sim || !this.stepping || sim.result || store.paused.value || this.d.mode() !== 'level') return;
    sim.step(toPlayerInput(snap, cam?.scrollX ?? 0, cam?.scrollY ?? 0));
    const events = sim.drainEvents();
    if (!events.length) return;
    this.ui.route(events, { x: cam?.scrollX ?? 0, y: cam?.scrollY ?? 0 });
    this.viewEvents.push(...events);
    playSimEvents(events, cam ? { x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 } : undefined);
  }

  /** Per frame, before the table renders: the portal's interpolation alpha. */
  frameStart(alpha: number): void {
    this.portal.alpha = alpha;
  }

  // ---------------------------------------------------------------- the level

  /** Builds `card`'s level, its sim and scene (queued; created on the next Phaser render) and its miniature. */
  private prepare(card: CardId, intro: boolean): Prepared {
    const run = this.run;
    const c = parseCard(card);
    const def = registry.level(card);
    // P2-T16.3: mob slots roll from the run's `spawns:<card>` stream (same seed, same level; `?seed=` reproduces it).
    const level = buildLevel(def, c, { rng: spawnRng(run.seed, card) });
    const look = levelLook(level.biome, registry.biome(level.biome));
    const seed = (run.seed ^ Math.imul(run.n + 1, 0x9e3779b1) ^ hashString(card)) >>> 0;
    const sim = createLevelSim(level, run, registry, seed);
    // DESIGN_BIBLE §4.4: the RULES tutorial has no death (hearts never drop; hazards respawn).
    sim.setGod(this.d.god() || c.kind === 'rules');
    this.sim = sim;
    this.viewEvents = [];
    this.d.view.start({
      sim, biome: level.biome, ...look, overview: this.d.flags.overview, hitboxes: this.d.flags.hitboxes, intro,
      shake: () => store.settings.value.shake,
      events: () => this.viewEvents.splice(0, this.viewEvents.length),
    });
    const face = this.direct_ ? null : paintFace(card, isHolo(run.deck, card));
    this.prepared = { card, name: def.name, level, look, face, mini: paintMiniature(card, level, look.pal) };
    return this.prepared;
  }

  /** Renders one Phaser frame now and copies it for the portal (the same task, so the buffer is still there). */
  private captureLevel(frames = 1): void {
    const now = performance.now();
    for (let i = 0; i < frames; i++) this.d.view.render(1, 0, now + i * 16, 1000 / 60);
    this.frame.capture(this.d.view.canvas);
  }

  /** `?card` and `goto`: a direct jump into a level (no table card; ARCHITECTURE §10). */
  direct(card: CardId): void {
    this.reset();
    if (!this.d.ctx.run) this.d.startRun();
    const run = this.run;
    run.deck.draw = run.deck.draw.filter((c) => c !== card);
    run.deck.current = card;
    this.d.table.scene.setStack(run.deck.draw, run.deck.discard);
    this.direct_ = card;
    this.prepare(card, false);
    this.d.setMode('level');
    this.d.view.render(0, 0, performance.now(), 1000 / 60);
    this.stepping = true;
    audio.music(songFor(card));
    showBanner(revealTitle(card));
    this.d.flow.go('LEVEL_PLAY', true);
  }

  /** Summary → continue: a new run. `?card` replays its card; otherwise the cards gather into a fresh deck. */
  toTable(): void {
    const replay = this.direct_;
    this.reset();
    const ctx = this.d.ctx;
    ctx.seed = (Math.imul(ctx.seed ^ (ctx.seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    ctx.streams = runStreams(ctx.seed);
    ctx.deck = newDeck(ctx.streams);
    ctx.run = null;
    if (replay) return this.direct(replay);
    this.d.setMode('table');
    audio.music('table');
    store.prompt.value = null;
    this.d.table.scene.gatherAll(ctx.deck.draw, () => this.d.tableFlow.reset());
  }

  /** Drops the level and the transition state (a new run, or a debug jump). */
  private reset(): void {
    this.ui.reset();
    this.offer = null;
    this.sim = null;
    this.prepared = null;
    this.direct_ = null;
    this.stepping = false;
    this.viewEvents = [];
    this.portal.release();
    this.voidHand.clear();
    this.d.view.scene.intro = null;
    setDissolve(this.d.view.canvas, null, 1);
    store.overlay.value = null;
    store.paused.value = false;
  }

  // ---------------------------------------------------------------- the states

  private install(): void {
    const { flow, table } = this.d;
    const scene = table.scene;
    const dt = 1 / TICK_HZ;
    const step = (): number => (this.t += dt * this.speed);
    const go = flow.go.bind(flow);

    flow.on('REVEAL', {
      enter: (from) => {
        this.t = 0;
        this.first = from === 'AWAIT_FIRST_DRAW';
        // The first draw enters during its flip; AUTO_REVEAL and VOID_REVEAL arrive face-up.
        if (from !== 'AWAIT_FIRST_DRAW') this.revealed = true;
        else this.revealed = false;
        this.prepared = null;
      },
      tick: () => {
        if (!this.revealed) return;
        if (!this.prepared) {
          const card = this.run.deck.current!;
          // DESIGN_BIBLE §7.3: a holo card's Prism Reel picks the new weapon (`reel` stream) before the level is
          // built, so the sim plays it (the reel only shows the result); built first, the level kept the old one.
          this.reelFrom = this.holo ? this.run.weapon : null;
          if (this.holo) this.run.weapon = rollPrismReel(this.run.weapon, this.d.ctx.streams);
          this.prepare(card, true); // the title banner is the table's (`revealTitle`, on 'revealed')
        }
        const t = step();
        if (this.holo && t >= FLOW.holoSweep / TICK_HZ) go('PRISM_REEL');
        else if (!this.holo && t >= ((this.first ? FLOW.diveDelayFirst : FLOW.diveDelay) - FLOW.miniature) / TICK_HZ) go('DIVE_IN');
      },
    });

    flow.on('PRISM_REEL', {
      enter: () => {
        // DESIGN_BIBLE §7.3: always one of the other weapons (the Joker's 10%), rolled in REVEAL before the level was built;
        // BAZAAR's overlay shows it.
        const run = this.run;
        const from = this.reelFrom ?? run.weapon;
        store.overlay.value = { id: 'prism-reel', data: { from, to: run.weapon, toName: WEAPON_NAMES[run.weapon] } };
        audio.play('ui.open');
      },
      tick: () => {
        if (store.overlay.value?.id !== 'prism-reel') go('DIVE_IN');
      },
    });

    flow.on('DIVE_IN', {
      enter: () => {
        this.t = 0;
        this.phase = 'mini';
        this.miniStep = -1;
        this.holo = false;
      },
      tick: () => this.diveTick(step),
      exit: () => {
        this.d.view.scene.intro = null;
        setDissolve(this.d.view.canvas, null, 1);
      },
    });

    flow.on('LEVEL_PLAY', {
      tick: () => {
        const r = this.sim?.result;
        if (r === 'clear') go('LEVEL_CLEAR');
        else if (r === 'dead') go('DEATH');
      },
    });

    flow.on('LEVEL_CLEAR', {
      enter: () => {
        this.t = 0;
        this.stepping = false;
        const run = this.run;
        run.stats.ticks += this.sim?.state.tick ?? 0;
        // The exit gate's reward (the user, 2026-12-09; src/sim/rewards.ts): a number card or a court offers its
        // suit's over the frozen level, and the tally waits for the pick. A won court offers its trophy first
        // (2026-12-11). Other cards tally at once.
        this.taken = null;
        this.trophy = null;
        const card = this.prepared!.card;
        const offers = [rollTrophy(card), rollReward(run, this.d.ctx.streams, card)].filter((o): o is RewardOffer => o !== null);
        this.offer = offers.shift() ?? null;
        this.later = offers;
        if (this.offer) {
          store.overlay.value = { id: 'reward', data: rewardData(run, this.offer) };
          audio.play('ui.open');
        } else this.tally();
      },
      tick: () => {
        if (this.offer) return; // the reward is still being chosen
        const t = step();
        const ease = FLOW.cameraEase / TICK_HZ;
        const out = FLOW.tally / TICK_HZ - ease;
        // The camera eases back out to the whole card, so the pull-out starts from the dive's last frame.
        if (t >= out && !this.direct_) this.d.view.scene.intro = Math.max(0, 1 - (t - out) / ease);
        if (t >= FLOW.tally / TICK_HZ) go('PULL_OUT');
      },
    });

    flow.on('PULL_OUT', {
      enter: () => {
        this.t = 0;
        this.done = false;
        const p = this.prepared!;
        const sim = this.sim;
        const mini = paintMiniature(p.card, p.level, p.look.pal, sim?.state.sealsStanding, true);
        this.prepared = { ...p, mini };
        if (this.direct_) {
          // `?card`: no card on the felt to pull out of; the table simply returns.
          this.d.setMode('table');
          this.done = true;
          return;
        }
        this.d.view.scene.intro = 0;
        this.captureLevel();
        scene.active.setFace(mini);
        this.d.setMode('table');
        audio.music('table');
        this.portal.pullOut(scene.restingMatrix(p.card, new Matrix4()), this.frame, FLOW.pullOut / TICK_HZ, () => (this.done = true));
      },
      tick: () => {
        this.portal.tick(dt, this.speed);
        if (!this.done) return;
        const p = this.prepared!;
        this.sim = null;
        this.d.view.scene.intro = null;
        if (isVoidCard(p.card)) {
          const run = this.run;
          if (!run.voidOrder.length) startVoid(run, this.d.ctx.streams);
          const k = Math.max(run.voidIndex, run.voidOrder.indexOf(p.card));
          this.voidHand.setAside(k, p.mini);
          run.voidIndex = k + 1;
          run.deck.current = null;
          go(run.voidIndex < run.voidOrder.length ? 'VOID_REVEAL' : 'VICTORY');
          return;
        }
        if (!this.direct_) scene.bakeSnapshot(p.card, p.mini);
        go('DISCARD');
      },
    });

    flow.on('DISCARD', {
      enter: () => {
        this.t = 0;
        this.done = false;
        discardCurrent(this.run.deck);
        this.direct_ = null;
        scene.discardActive(() => (this.done = true));
      },
      tick: () => {
        if (!this.done) return;
        if (step() < FLOW.nextCard / TICK_HZ) return;
        go(this.run.deck.draw.length ? 'AUTO_REVEAL' : 'VOID_TRANSITION');
      },
    });

    flow.on('AUTO_REVEAL', {
      enter: () => {
        this.revealed = false;
        const id = drawNext(this.run);
        if (id) scene.autoReveal(id);
      },
    });

    flow.on('VOID_TRANSITION', {
      enter: () => {
        this.done = false;
        const run = this.run;
        startVoid(run, this.d.ctx.streams);
        scene.parlor.setEyes('lit');
        if (hasSequence('void.deal')) void playSequence('void.deal', scene, run.voidOrder).then(() => (this.done = true));
        else this.voidHand.deal(FLOW.voidDealEach / TICK_HZ, () => (this.done = true));
        showBanner('The Void hand', 'Four cards. The last is the God.', 2000);
      },
      tick: () => {
        this.voidHand.tick(dt * this.speed);
        if (this.done) go('VOID_REVEAL');
      },
    });

    flow.on('VOID_REVEAL', {
      enter: () => {
        this.t = 0;
        this.done = false;
        this.revealed = false;
        this.prepared = null;
        const run = this.run;
        const id = run.voidOrder[run.voidIndex]!;
        run.deck.current = id;
        audio.play('table.flip');
        // VOID registers `god.reveal` for the God's flip (src/table/sequences.ts); the stub flips every card alike.
        this.voidHand.reveal(run.voidIndex, id, scene.restingMatrix(id, new Matrix4()), FLOW.voidFlip / TICK_HZ, () => (this.done = true));
      },
      tick: () => {
        this.voidHand.tick(dt * this.speed);
        if (!this.done) return;
        if (!this.prepared) {
          const card = this.run.deck.current!;
          this.prepare(card, true);
          showBanner(revealTitle(card), undefined, FLOW.titleFirstMs);
          // SEAM (T07/T08): the Void and God arenas spawn their boss here, through the level's entities or the
          // shared boss state machine; until then they are graybox arenas whose exit is open.
        }
        if (step() >= (FLOW.diveDelayFirst - FLOW.miniature) / TICK_HZ) go('DIVE_IN');
      },
    });

    flow.on('VICTORY', {
      enter: () => {
        this.t = 0;
        this.won = true;
        this.d.profile.wins++;
        this.d.saveProfile();
        scene.parlor.setEyes('gone');
        showBanner('THE DEALER FALLS', undefined, (FLOW.deathToSummary / TICK_HZ) * 1000);
        audio.play('run.victory');
      },
      tick: () => {
        if (step() >= FLOW.deathToSummary / TICK_HZ) go('SUMMARY');
      },
    });

    flow.on('DEATH', {
      enter: () => {
        this.t = 0;
        this.won = false;
        this.stepping = false;
        audio.play('run.death');
        scene.dealerEyes();
      },
      tick: () => {
        if (step() >= FLOW.deathToSummary / TICK_HZ) go('SUMMARY');
      },
    });

    flow.on('SUMMARY', {
      enter: (from) => {
        // Abandon opens its own summary (src/game/menus.ts) and jumps here.
        if (from !== 'DEATH' && from !== 'VICTORY') return;
        const run = this.run;
        store.paused.value = true;
        const where = this.prepared ? `${this.prepared.name ? ` · ${this.prepared.name}` : ''}` : '';
        store.overlay.value = {
          id: 'summary',
          data: buildSummary(run, {
            won: this.won,
            levelTicks: this.won ? 0 : (this.sim?.state.tick ?? 0),
            ...(this.won || !run.deck.current ? {} : { cause: `Fell on ${cardLabel(run.deck.current)}${where}` }),
          }),
        };
      },
    });
  }

  /** DIVE_IN's beats: miniature → dive → dissolve → camera ease (Nil drops in) → LEVEL_PLAY. */
  private diveTick(step: () => number): void {
    const p = this.prepared!;
    const scene = this.d.table.scene;
    const dt = 1 / TICK_HZ;
    if (this.phase === 'mini') {
      // The face dithers into the level's miniature (4×4 Bayer, 17 levels).
      const t = Math.min(1, step() / (FLOW.miniature / TICK_HZ));
      const k = Math.floor(t * 16);
      if (k !== this.miniStep) {
        this.miniStep = k;
        scene.active.setFace(p.face ? ditherFaces(p.face, p.mini, (k + 0.5) / 16, this.mixed) : p.mini);
      }
      if (t < 1) return;
      scene.active.setFace(p.mini);
      this.phase = 'dive';
      this.done = false;
      this.d.view.scene.intro = 0;
      this.captureLevel(2); // the scene's create, then its first frame on the whole-card camera
      const world = scene.restingMatrix(p.card, new Matrix4());
      this.portal.dive(world, this.frame, FLOW.dive / TICK_HZ, () => (this.done = true));
      return;
    }
    if (this.phase === 'dive') {
      this.portal.tick(dt, this.speed);
      if (!this.done) return;
      this.phase = 'dissolve';
      this.t = 0;
      this.portal.hold();
      this.d.setMode('level', true);
      setDissolve(this.d.view.canvas, 0, this.d.scale());
      audio.music(songFor(p.card));
      return;
    }
    if (this.phase === 'dissolve') {
      const t = (this.t += dt) / (FLOW.dissolve / TICK_HZ);
      setDissolve(this.d.view.canvas, t, this.d.scale());
      if (t < 1) return;
      this.d.setMode('level');
      this.portal.release();
      this.phase = 'ease';
      this.t = 0;
      this.stepping = true;
      return;
    }
    // The camera ease (ARCHITECTURE §6.4) while the sim runs Nil's drop-in.
    const t = (this.t += dt) / (FLOW.cameraEase / TICK_HZ);
    this.d.view.scene.intro = Math.min(1, t);
    if (t >= 1) this.d.flow.go('LEVEL_PLAY');
  }
}
