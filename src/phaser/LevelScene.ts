/**
 * The level view (ARCHITECTURE §4.2, §7.3). Builds tile layers from the `BuiltLevel`, draws the frame, seals,
 * Nil (`nilView.ts`) and the light layer, and runs the camera. It only reads the sim: positions are
 * lerp(prev, cur, alpha) snapped to whole pixels; events become shake and VFX (audio: P2-T14). One scene, restarted
 * per level.
 */
import Phaser from 'phaser';
import type { BiomeDef, SimEvent } from '../schema/index.ts';
import { SUB } from '../sim/platformer/collide.ts';
import { T } from '../sim/platformer/tilemap.ts';
import type { LevelSim } from '../sim/level/sim.ts';
import { ActorView } from './actorView.ts';
import { BoonView } from './boonView.ts';
import { CameraRig } from './camera.ts';
import { DummyView } from './dummyView.ts';
import { MechanicsView } from './mechanicsView.ts';
import { NilView } from './nilView.ts';
import { SlashView } from './slashView.ts';
import { WhirlView } from './whirlView.ts';
import { voidAmount, VoidRageView } from './voidRage.ts';
import { cueVfx, Fx, playVfx } from './vfx.ts';
import { Juice } from './juice.ts';
import { attachJuicePass } from './post.ts';
import { store } from '../ui/store.ts';
import { rumble } from '../core/haptics.ts';
import { backwallFrame, makeFrame, makeLightDisc, makeMechSheet, makeNilBox, makeSeal, makeTileset, MECH, type TilePalette } from './placeholderArt.ts';
import { BiomeView } from './biomeView.ts';
import { drawIndexGate, FREE_PAST, makeBound } from './freeLayout.ts';
import { mechSheet } from './levelLook.ts';
import { ObjectiveView } from './objectiveView.ts';

const TS = 16;
const VIEW_W = 640;
const VIEW_H = 360;
type Player = LevelSim['state']['player'];

/** DESIGN_BIBLE §2.1: Nil's self-light radius, 4 tiles, centred on the mask (px above the feet). */
const NIL_LIGHT = 4 * TS;
/** The void unleashed (2026-12-11): he burns, lighting the dark round him violet (radius, px; the tint it multiplies by). */
const VOID_LIGHT = 6 * TS;
const VOID_LIGHT_TINT = 0xc8a2ff;
const MASK_Y = 23;

export interface LevelSceneData {
  readonly sim: LevelSim;
  /** Biome id (texture keys) and its tile colours. */
  readonly biome: string;
  readonly pal: TilePalette;
  /** Darkness layer: 0 = none; ambient colour it multiplies toward. */
  readonly darkness: number;
  readonly ambient: string;
  /** The registered biome: its real sheets replace the placeholders by key (`levelLook.ts`, `biomeView.ts`). */
  readonly def?: BiomeDef;
  readonly overview: boolean;
  readonly hitboxes: boolean;
  /** 0–1, the Shake setting. */
  readonly shake: () => number;
  /** Sim events for the view, drained by the game each frame. */
  readonly events: () => SimEvent[];
  /** Start on the "whole card" camera for the dive's camera ease (ARCHITECTURE §6.4); the flow drives `intro`. */
  readonly intro?: boolean;
}

/** ARCHITECTURE §6.4: the camera ease's curve (ease-out cubic). */
const easeOut3 = (t: number): number => 1 - Math.pow(1 - t, 3);

/** Mixes a hex colour toward white by (1 − darkness): the MULTIPLY layer's fill. */
function darkFill(ambient: string, darkness: number): number {
  const n = parseInt(ambient.slice(1), 16);
  const mix = (c: number): number => Math.round(255 + (c - 255) * darkness);
  return (mix((n >> 16) & 255) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255);
}

export class LevelScene extends Phaser.Scene {
  /** Interpolation alpha and the look input for this frame, set by the game before `game.step`. */
  alpha = 0;
  look: -1 | 0 | 1 = 0;
  frames = 0;
  /**
   * The camera ease (ARCHITECTURE §6.4), set by the flow: 0 = the whole card, 1 = gameplay (zoom 1 on Nil); null when
   * no ease runs. Non-integer zoom only while it is below 1 (a transition effect).
   */
  intro: number | null = null;
  private d!: LevelSceneData;
  private rig!: CameraRig;
  private nil!: NilView;
  private fx!: Fx;
  private slash!: SlashView;
  private dummies!: DummyView;
  private actors!: ActorView;
  private boons!: BoonView;
  /** The void bar unleashed: Nil's flames, horns and eyes, the claws and the beam. */
  private voidView!: VoidRageView;
  private whirl!: WhirlView;
  private tileVersion = 0;
  private mechanics!: MechanicsView;
  private objectives!: ObjectiveView;
  /** A `playerLight` event's radius (px) and the frame it ends (the Candlewarden's flare). */
  private nilLight: { r: number; until: number } | null = null;
  private mech!: Phaser.Tilemaps.TilemapLayer;
  private dynamicTiles: [number, number][] = [];
  private light?: Phaser.GameObjects.RenderTexture;
  private lightKey = '';
  private fill = 0xffffff;
  private boxes?: Phaser.GameObjects.Graphics;
  private biome?: BiomeView;
  /** Where homing particles fly: Nil's chest (px), updated in place every frame. */
  private readonly fxTarget = { x: 0, y: 0 };
  /** Screen juice (P3-PX-T03): kicks, shake and the post pass; none on the overview camera. */
  private juice?: Juice;
  /** Movement juice (P3-PX-T05): Nil's last fall speed (tiles/s) for his landing, the wall-slide and heartbeat timers. */
  private fallSpeed = 0;
  private slideT = 0;
  private beatT = 0;

  constructor() {
    super('level');
  }

  create(data: LevelSceneData): void {
    this.d = data;
    this.frames = 0;
    this.intro = data.intro && !data.overview ? 0 : null;
    const { sim, pal } = data;
    const level = sim.level;
    const { w: W, h: H } = level;
    // P2-T16.3: a free level sits in the biome's dark (no felt) inside its dark bound; a card layout keeps the felt and gilt.
    const free = level.layout === 'free';
    this.cameras.main.setBackgroundColor(free ? (pal.back[0] ?? '#0d0a10') : '#121a3a');

    // Textures (cached by key across restarts): the biome's atlases when loaded, else placeholders.
    const def = data.def;
    const realTiles = def && this.textures.exists(def.tileset) ? def.tileset : null;
    const realMech = def && this.textures.exists(mechSheet(def)) ? mechSheet(def) : null;
    const tilesKey = realTiles ?? `ph-tiles-${data.biome}`;
    const mechKey = realMech ?? `ph-mech-${data.biome}`;
    const frameKey = free ? makeBound(this, level, pal) : `ph-frame-${W}x${H}`;
    if (!realTiles) makeTileset(this, tilesKey, pal);
    if (!realMech) makeMechSheet(this, mechKey, pal);
    if (!free) makeFrame(this, frameKey, W, H);
    makeNilBox(this, 'ph-nil');
    makeSeal(this, 'ph-seal');

    // Tile layers: backwall (30), terrain (40), mechanics (40), frame (40).
    const map = this.make.tilemap({ width: W, height: H, tileWidth: TS, tileHeight: TS });
    const tiles = map.addTilesetImage('terrain', tilesKey, TS, TS, 0, 0, 1)!;
    const mechTiles = map.addTilesetImage('mech', mechKey, TS, TS, 0, 0, 1)!;
    const back = map.createBlankLayer('back', mechTiles)!.setDepth(30);
    const terrain = map.createBlankLayer('terrain', tiles)!.setDepth(40);
    this.mech = map.createBlankLayer('mech', mechTiles)!.setDepth(41);
    this.dynamicTiles = [];
    // The backwall also goes under terrain edges and mechanics next to it, so jagged tile outlines show wall, not sky.
    const walled = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && level.backwall[y * W + x] === 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const t0 = level.map.get(x, y);
        const under = t0 !== T.Empty && t0 !== T.Frame && (walled(x - 1, y) || walled(x + 1, y) || walled(x, y - 1) || walled(x, y + 1));
        if (level.backwall[i] || under) back.putTileAt(1 + backwallFrame(x, y), x, y);
        const b = level.blob[i]!;
        if (b !== 255) terrain.putTileAt(1 + b, x, y);
        const t = level.map.get(x, y);
        const frame = this.mechFrame(x, y, t);
        if (frame !== null) this.mech.putTileAt(1 + frame, x, y);
        if (t === T.Crumble || t === T.Gate || t === T.Bridge || t === T.Breakable) this.dynamicTiles.push([x, y]);
      }
    this.add.image(0, 0, frameKey).setOrigin(0).setDepth(42);
    if (free) drawIndexGate(this, level, pal);
    this.biome = def ? new BiomeView(this, level, def) : undefined;

    // Seals, nests, urns, the exit and the rank-7 front (P2-T08); it refreshes terrain when walls break.
    this.objectives = new ObjectiveView(this, sim, terrain, back, backwallFrame);
    this.nilLight = null;

    // Nil and the VFX layer.
    this.nil = new NilView(this, 'ph-nil');
    this.fx = new Fx(this);
    // P3-PX-T02: debris bounces off the live terrain (one-ways only from above), dust takes the biome's rock colours.
    this.fx.solid = (x, y, fromY) => {
      const tx = Math.floor(x / TS);
      const ty = Math.floor(y / TS);
      return level.map.solid(tx, ty) || (level.map.oneWay(tx, ty) && Math.floor(fromY / TS) < ty);
    };
    this.fx.ground = [...pal.rock].reverse().slice(0, 3).map((c) => parseInt(c.slice(1), 16));
    this.fx.target = this.fxTarget;
    this.slash = new SlashView(this, this.fx);
    this.dummies = new DummyView(this);
    this.actors = new ActorView(this, this.fx);
    this.boons = new BoonView(this);
    this.voidView = new VoidRageView(this);
    this.whirl = new WhirlView(this, this.fx);
    this.tileVersion = 0;
    this.mechanics = new MechanicsView(this, sim, pal);

    // Light layer (90): screen-space, MULTIPLY.
    this.light = undefined;
    if (data.darkness > 0 && !data.overview) {
      this.fill = darkFill(data.ambient, data.darkness);
      this.lightKey = makeLightDisc(this, NIL_LIGHT);
      this.light = this.add.renderTexture(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H).setOrigin(0.5).setScrollFactor(0).setDepth(90).setBlendMode(Phaser.BlendModes.MULTIPLY);
    }
    this.boxes = data.hitboxes ? this.add.graphics().setDepth(130) : undefined;

    // Camera.
    const cam = this.cameras.main;
    this.rig = new CameraRig(VIEW_W, VIEW_H, W * TS, H * TS, free ? FREE_PAST : undefined, level.def.cameraLift ?? 0);
    if (data.overview) {
      const zoom = Math.min(VIEW_W / ((W + 2) * TS), VIEW_H / ((H + 2) * TS));
      cam.setZoom(zoom);
      cam.centerOn((W * TS) / 2, (H * TS) / 2);
    } else {
      cam.setZoom(1);
      this.rig.snap(this.target());
    }
    // P3-PX-T03: the effects' screen juice (kicks, flashes, impact frames, split, drain) through `fx.juice`.
    this.juice = data.overview ? undefined : new Juice(this.rig, attachJuicePass(this, cam), { reducedMotion: () => store.settings.value.reducedMotion });
    if (this.juice) {
      this.juice.rumbleSink = rumble;
      this.fx.juice = this.juice;
    }
  }

  private mechFrame(x: number, y: number, t: T): number | null {
    const map = this.d.sim.level.map;
    switch (t) {
      case T.OneWay:
        return MECH.oneway;
      case T.Spike:
        return [MECH.spikeUp, MECH.spikeDown, MECH.spikeLeft, MECH.spikeRight][map.spikeDir[map.idx(x, y)]!]!;
      case T.Crumble:
        return map.crumbleState(x, y) === 'gone' ? null : map.crumbleState(x, y) === 'shaking' ? MECH.crumbleShake : MECH.crumble;
      case T.Liquid:
        return MECH.liquid;
      case T.Vine:
        return MECH.vine;
      case T.Ladder:
        return MECH.ladder;
      case T.Bounce:
        return MECH.bounce;
      case T.Updraft:
        return MECH.updraft;
      case T.Bridge:
        return map.oneWay(x, y) ? MECH.bridgeLit : MECH.bridgeOff;
      case T.Gate:
        return map.solid(x, y) ? MECH.gateClosed : MECH.gateOpen;
      default:
        return null;
    }
  }

  /** The camera ease: from the whole card (centred, contained) to the gameplay scroll `sx, sy` at zoom 1. */
  private easeCamera(sx: number, sy: number, t: number): void {
    const cam = this.cameras.main;
    const W = this.d.sim.level.w * TS;
    const H = this.d.sim.level.h * TS;
    const whole = Math.min(VIEW_W / (W + 2 * TS), VIEW_H / (H + 2 * TS));
    const e = easeOut3(Math.max(0, t));
    // The view's extent (1 / zoom) eases evenly; the centre slides from the card's middle onto Nil.
    const zoom = 1 / (1 / whole + (1 - 1 / whole) * e);
    cam.setZoom(zoom);
    cam.centerOn(W / 2 + (sx + VIEW_W / 2 - W / 2) * e, H / 2 + (sy + VIEW_H / 2 - H / 2) * e);
  }

  /** Nil's interpolated centre x / feet y in px. */
  private nilPos(): { x: number; feet: number } {
    const p = this.d.sim.state.player;
    const prev = this.d.sim.state.prev;
    const a = this.alpha;
    const x = prev.x + (p.x - prev.x) * a;
    const y = prev.y + (p.y - prev.y) * a;
    return { x: ((x + p.w / 2) / SUB) * TS, feet: ((y + p.h) / SUB) * TS };
  }

  /**
   * Debug (`__SPADE__.vfx`, P3-PX): plays an effect at Nil + (dx, dy) tiles, facing his way unless `dir` is given;
   * returns where it played on screen (grid px), so a snap can crop to it.
   */
  debugVfx(id: string, dx = 2, dy = -1, dir?: number): { x: number; y: number } {
    const p = this.d.sim.state.player;
    const pos = this.nilPos();
    const x = pos.x / TS + dx * p.facing;
    const y = pos.feet / TS + dy;
    playVfx(this.fx, id, x, y, dir ?? p.facing);
    const cam = this.cameras.main;
    return { x: Math.round(x * TS - cam.scrollX), y: Math.round(y * TS - cam.scrollY) };
  }

  /** P3-PX-T05: juice read from Nil's state: his fall speed, grit off a wall he slides down, the last heart's beat. */
  private moveJuice(p: Player, pos: { x: number; feet: number }, dt: number): void {
    if (!p.grounded) this.fallSpeed = Math.abs(p.vy);
    if (p.wallSlide !== 0) {
      this.slideT -= dt;
      if (this.slideT <= 0) {
        this.slideT = 0.06;
        playVfx(this.fx, 'nil.wallslide', (pos.x + (p.wallSlide * p.w * TS) / SUB / 2) / TS, (pos.feet - 8) / TS, p.wallSlide);
      }
    } else this.slideT = 0;
    if (store.hud.value?.hearts === 1 && !this.d.sim.result) {
      this.beatT -= dt;
      if (this.beatT <= 0) {
        this.beatT = 1.1;
        playVfx(this.fx, 'nil.heartbeat', pos.x / TS, pos.feet / TS);
      }
    } else this.beatT = 0.4;
  }

  private target() {
    const p = this.d.sim.state.player;
    const pos = this.nilPos();
    return { x: pos.x, feet: pos.feet, facing: p.facing, grounded: p.grounded, look: this.look, still: Math.abs(p.vx) < 0.5 };
  }

  override update(_time: number, delta: number): void {
    this.frames++;
    const dt = Math.min(0.1, delta / 1000);
    const { sim } = this.d;
    const p = sim.state.player;

    let snapCamera = false;
    for (const ev of this.d.events()) {
      if (ev.kind === 'shake') {
        if (this.juice) this.juice.trauma(ev.trauma);
        else this.rig.addTrauma(ev.trauma);
      }
      else if (ev.kind === 'vfx') {
        // P3-PX-T05: a landing (dust with no direction) plays by how fast he fell.
        if (ev.id === 'nil.dust' && ev.dir === undefined) playVfx(this.fx, 'nil.land', ev.x, ev.y, this.fallSpeed);
        else playVfx(this.fx, ev.id, ev.x, ev.y, ev.dir ?? 1);
        if (ev.id === 'nil.respawn') snapCamera = true;
      } else if (ev.kind === 'glint' || ev.kind === 'light' || ev.kind === 'lightsOut') this.actors.event(ev, sim.state.actors);
      else if (ev.kind === 'playerLight') this.nilLight = { r: Math.max(1, Math.round(ev.radius * TS)), until: this.frames + Math.round((ev.ticks / 120) * 60) };
      else if (ev.kind === 'cue') {
        // P3-PX-T05: some cues also get an effect (a boss's roar and defeat, tells, gates, the flip, footsteps).
        const id = cueVfx(ev.id);
        if (id) {
          const at = this.nilPos();
          // An enemy's cue aims from where it happened toward Nil (its attacks face him); the rest take Nil's facing.
          const dir = ev.id.startsWith('enemy.') && ev.x !== undefined ? (at.x / TS >= ev.x ? 1 : -1) : p.facing;
          playVfx(this.fx, id, ev.x ?? at.x / TS, ev.y ?? at.feet / TS, dir);
        }
      }
    }

    // Nil: interpolate, then snap. Unleashed, the void takes him (his tint, rim and halo).
    const pos = this.nilPos();
    this.nil.voidK = voidAmount(sim.state.rage);
    this.nil.update(sim.state.nil, p, Math.round(pos.x), Math.round(pos.feet), dt, sim.state.hitstop);
    this.slash.update(sim.state.weapon, p, Math.round(pos.x), Math.round(pos.feet), sim.state.hitstop);
    this.dummies.update(sim.state.dummies);
    this.actors.update(sim.state.actors, sim.state.projectiles, sim.state.hitstop > 0 ? 1 : this.alpha, dt);
    const lerpA = sim.state.hitstop > 0 ? 1 : this.alpha;
    this.boons.update(sim.boons.state, Math.round(pos.x), Math.round(pos.feet), dt, sim.level.map.h * TS, sim.state.weapon.empower, p.facing, lerpA);
    // Chronos: the whole screen goes black and white while time is stopped (eased in and out).
    this.juice?.mono(sim.boons.state.chronos ? 1 : 0);
    // The void bar unleashed: Nil burns, and the screen sinks toward violet-black while it lasts (eased in and out).
    const rage = sim.state.rage;
    const cam0 = this.cameras.main;
    this.voidView.update(rage, this.nil, Math.round(pos.x), Math.round(pos.feet), p.vx, p.grounded, sim.state.hitstop, dt,
      { x0: cam0.scrollX - 32, y0: cam0.scrollY - 32, x1: cam0.scrollX + VIEW_W + 32, y1: cam0.scrollY + VIEW_H + 32 }, store.settings.value.reducedMotion);
    this.juice?.voidSight(rage.left > 0 ? Math.min(1, rage.left / 90) : 0);
    this.whirl.update(sim.state.whirl.whirl, sim.state.hitstop, sim.state.hitstop > 0 ? 1 : this.alpha, dt);
    this.mechanics.update(this.frames);
    this.fxTarget.x = pos.x;
    this.fxTarget.y = pos.feet - 14;
    if (!store.paused.value) this.moveJuice(p, pos, dt);
    this.fx.update(dt);
    this.juice?.update(dt);

    // Tiles and seals that change (P2-T07: cells an actor changed with `setTile` join the refresh list).
    if (sim.state.tileVersion !== this.tileVersion) {
      this.tileVersion = sim.state.tileVersion;
      for (const [x, y] of sim.state.tileEdits) if (!this.dynamicTiles.some(([a, b]) => a === x && b === y)) this.dynamicTiles.push([x, y]);
    }
    for (const [x, y] of this.dynamicTiles) {
      const f = this.mechFrame(x, y, sim.level.map.get(x, y));
      const cur = this.mech.getTileAt(x, y)?.index ?? -1;
      const want = f === null ? -1 : 1 + f;
      if (cur !== want) {
        if (want < 0) this.mech.removeTileAt(x, y);
        else this.mech.putTileAt(want, x, y);
      }
    }
    this.objectives.update(this.frames, sim.state.hitstop > 0 ? 1 : this.alpha);

    // Camera.
    const cam = this.cameras.main;
    if (!this.d.overview) {
      if (snapCamera) this.rig.snap(this.target());
      this.rig.update(this.target(), dt);
      const s = this.rig.scroll(this.d.shake());
      if (this.intro !== null && this.intro < 1) this.easeCamera(s.x, s.y, this.intro);
      else {
        if (cam.zoom !== 1) cam.setZoom(1);
        cam.setScroll(s.x, s.y);
      }
    }
    this.biome?.update(this.frames, dt);

    // Light layer: darkness everywhere, Nil's dithered self-light around the mask.
    if (this.light) {
      // World → screen (zoom is 1 in play; the camera ease scales about the view's centre), the darkness fading in.
      const z = cam.zoom;
      // Nil's self-light: 4 tiles, or a `playerLight` event's radius while it lasts.
      if (this.nilLight && this.frames >= this.nilLight.until) this.nilLight = null;
      const nr = this.nilLight?.r ?? NIL_LIGHT;
      const lx = Math.round((pos.x - cam.scrollX - VIEW_W / 2) * z + VIEW_W / 2 - nr);
      const ly = Math.round((pos.feet - MASK_Y - cam.scrollY - VIEW_H / 2) * z + VIEW_H / 2 - nr);
      this.light.setScale(1 / z).setAlpha(this.intro === null ? 1 : easeOut3(Math.min(1, this.intro)));
      this.light.clear();
      this.light.fill(this.fill);
      for (const l of this.biome?.pools(this.frames) ?? []) this.light.draw(l.key, Math.round(l.x - cam.scrollX - l.r), Math.round(l.y - cam.scrollY - l.r), 1, l.tint);
      this.light.draw(this.nilLight ? makeLightDisc(this, nr) : this.lightKey, lx, ly);
      // Unleashed, the void fire is a light of its own (it eases with the void's hold on him, in quarter steps).
      const vk = voidAmount(sim.state.rage);
      if (vk > 0) {
        const vr = VOID_LIGHT;
        const vx = Math.round((pos.x - cam.scrollX - VIEW_W / 2) * z + VIEW_W / 2 - vr);
        const vy = Math.round((pos.feet - MASK_Y - cam.scrollY - VIEW_H / 2) * z + VIEW_H / 2 - vr);
        this.light.draw(makeLightDisc(this, vr), vx, vy, Math.ceil(vk * 4) / 4, VOID_LIGHT_TINT);
      }
      this.actors.drawLights(this.light, cam, (r) => makeLightDisc(this, r));
      this.objectives.drawLights(this.light, cam, (r) => makeLightDisc(this, r));
      this.fx.drawLights(this.light, cam, (r) => makeLightDisc(this, r));
    }

    // Hitboxes.
    if (this.boxes) {
      this.boxes.clear();
      this.boxes.lineStyle(1, 0x7fd89a, 1);
      this.boxes.strokeRect(Math.round((p.x / SUB) * TS) + 0.5, Math.round((p.y / SUB) * TS) + 0.5, Math.round((p.w / SUB) * TS) - 1, Math.round((p.h / SUB) * TS) - 1);
      // Hurtboxes of everything hittable (amber) and Nil's live weapon box (red).
      const rect = (b: { x0: number; y0: number; x1: number; y1: number }): void =>
        void this.boxes!.strokeRect(Math.round(b.x0 * TS) + 0.5, Math.round(b.y0 * TS) + 0.5, Math.round((b.x1 - b.x0) * TS) - 1, Math.round((b.y1 - b.y0) * TS) - 1);
      this.boxes.lineStyle(1, 0xf0b040, 1);
      for (const h of sim.hits.all()) rect(h.box());
      const ab = sim.attackBox();
      if (ab) {
        this.boxes.lineStyle(1, 0xff4040, 1);
        rect(ab);
      }
    }
  }
}
