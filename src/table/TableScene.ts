/**
 * The 3D parlor table (DESIGN_BIBLE §4.2; ARCHITECTURE §13: the demo's TableScene as v1 ported it): the physical
 * deck, the riffle and wash shuffles, the manual drag-and-flip of the first card, the scripted auto-reveal, the
 * RULES card floating on and the discard toss. Presentation only: the deck ORDER comes from src/sim/deck, which this
 * scene mirrors physically (the card-table-physics skill). Every timing is the demo's (SHUFFLE_SCENE §3).
 *
 * Changes from the demo: no prop clicks (the Altar and Wardrobe are gone); pixel faces and backs (faces.ts,
 * backArt.ts); sounds through `audio.play` (DESIGN_BIBLE §16.3 ids); a holo card plays its sweep at the reveal and
 * keeps a faint shimmer; landscape cards land yawed 90° so the dive never rolls.
 */
import * as THREE from 'three';
import { audio } from '../audio/api.ts';
import { EventBus } from '../core/events.ts';
import { hashString, Rng } from '../core/rng.ts';
import { UI } from '../content/palettes.ts';
import type { CardId } from '../schema/index.ts';
import { allSuitedCards } from '../sim/cards.ts';
import type { RiffleResult } from '../sim/deck/deck.ts';
import { midnightBack } from './cards/backArt.ts';
import { ActiveCardMesh, DeckMesh, type FaceImage, type HoloFx } from './cards/deckMesh.ts';
import { CARD_L, CARD_T, CARD_W } from './cards/geometry.ts';
import { faceOrientation, paintFace } from './faces.ts';
import { CardPhysics, initRapier, type Pose } from './physics/cardPhysics.ts';
import { buildCandleRoomEnv, buildParlor, LAYOUT, type Parlor } from './props.ts';
import { spillLayout } from './shuffle/spill.ts';

/** What the scene tells the flow (SHUFFLE_SCENE §5: riffleDone, gathered, drawn, revealed, discarded). */
export interface TableEvents {
  shuffleStart: { kind: 'riffle' | 'wash' };
  riffleDone: { cut: number };
  gathered: Record<string, never>;
  drawn: { id: CardId };
  putBack: Record<string, never>;
  revealed: { id: CardId; holo: boolean };
  discarded: { id: CardId };
}

/** The riffle's sim side, supplied by the flow: the cut at the split, then the GSR riffle on release. */
export interface RiffleHooks {
  cut(): number;
  commit(cut: number): { result: RiffleResult; order: CardId[] };
}

interface Tween {
  i: number;
  from: Pose;
  to: Pose;
  t: number;
  dur: number;
  delay: number;
  arc: number;
  /** Extra rotation about the card's long axis (radians), applied progressively. */
  roll: number;
  bendPeak: number;
  ease: (t: number) => number;
  done?: () => void;
}

export type TableMode = 'idle' | 'riffleSplit' | 'riffleDrop' | 'wash' | 'gather' | 'awaitDraw' | 'holding' | 'busy';

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
const linear = (t: number): number => t;

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _up = new THREE.Vector3(0, 1, 0);
const _ndc = new THREE.Vector2();
const FLIP_Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);

function pose(p = new THREE.Vector3(), q = new THREE.Quaternion()): Pose {
  return { p, q };
}

/** Physical cards: the 54 and RULES (Loki's Jokers take over a replaced card's body). */
export const TABLE_CARD_IDS: readonly CardId[] = [...allSuitedCards(), 'JK1', 'JK2', 'RULES'];

/** The holo reveal sweep (DESIGN_BIBLE §4.5): 0.5 s corner to corner, the suit accents and gilt. */
export const HOLO_SWEEP_S = 0.5;
const ui = UI.ramps;
export const DEFAULT_HOLO_FX: HoloFx = {
  bandColors: [ui['suits']![0]!, ui['suits']![1]!, ui['gilt']![2]!, ui['suits']![2]!, ui['suits']![3]!],
  bandWidthPx: 18,
  angleDeg: 54,
};

/** The room's background (TABLE `room`). */
const TABLE_BACKGROUND = '#050308';

export class TableScene {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly events = new EventBus<TableEvents>();
  physics!: CardPhysics;
  deckMesh!: DeckMesh;
  active!: ActiveCardMesh;
  parlor!: Parlor;
  /** Physical card index → card id. */
  readonly ids: CardId[] = [...TABLE_CARD_IDS];
  private readonly idx = new Map<CardId, number>();
  /** Card ids in the physical stack, top first (mirrors the sim's draw pile). */
  stack: CardId[] = [];
  discards: CardId[] = [];
  activeId: CardId | null = null;
  private activeIndex = -1;
  private readonly hidden = new Set<number>();
  private readonly tweens: Tween[] = [];
  private readonly scripted = new Map<number, Pose>();
  private readonly bends = new Float32Array(64);
  mode: TableMode = 'idle';
  time = 0;
  private readonly rp = pose();
  private readonly camBase = new THREE.Vector3(0, 41, 41);
  private readonly camLook = new THREE.Vector3(0, 0, 1);
  readonly pointer = new THREE.Vector2(0, 0);
  private pointerDown = false;
  private readonly pointerWorld = new THREE.Vector3();
  private readonly dragStart = new THREE.Vector2();
  private riffle: { cut: number; order: CardId[]; split: number; bend: number; lastY: number; speed: number } | null = null;
  private riffleBy: 'drag' | 'button' = 'drag';
  /** Presentation randomness only (spill jitter, arcs, the toss): never the sim's streams. */
  private readonly rng = new Rng(hashString('table'));
  private holoT = -1;
  private riffleHooks: RiffleHooks | null = null;
  private autoRiffleT = -1;
  /** While false the scene ignores pointer input (overlays, transitions). */
  interactive = true;
  cameraOverride: ((cam: THREE.PerspectiveCamera) => void) | null = null;
  /** Whether a card is holo (the sim's roll at deck build, DESIGN_BIBLE §4.5), supplied by the flow. */
  holoOf: (id: CardId) => boolean = () => false;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 1, 900);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camLook);
    this.ids.forEach((id, i) => this.idx.set(id, i));
  }

  async init(renderer: THREE.WebGLRenderer): Promise<void> {
    await initRapier();
    this.physics = new CardPhysics(this.ids.length);
    const back = midnightBack();
    this.deckMesh = new DeckMesh(this.ids.length, back);
    this.active = new ActiveCardMesh(back);
    this.active.setHoloFx(DEFAULT_HOLO_FX);
    this.parlor = buildParlor(7, 1024);
    this.scene.add(this.parlor.root, this.deckMesh.mesh, this.active.mesh);
    this.scene.environment = buildCandleRoomEnv(renderer);
    this.scene.environmentIntensity = 0.35;
    this.scene.background = new THREE.Color(TABLE_BACKGROUND);
    this.scene.fog = new THREE.Fog(TABLE_BACKGROUND, 160, 420);
    for (let i = 0; i < this.ids.length; i++) this.paintThumb(i);
  }

  private face(id: CardId): FaceImage {
    return paintFace(id, this.holoOf(id));
  }

  private paintThumb(i: number): void {
    this.deckMesh.paintLayer(i, this.face(this.ids[i]!));
  }

  /** DESIGN_BIBLE §4.2: the Dealer's eyes brighten for a second. */
  dealerEyes(): void {
    this.parlor.brightenEyes();
  }

  indexOf(id: CardId): number {
    const i = this.idx.get(id);
    if (i === undefined) throw new Error(`No physical card for ${id}`);
    return i;
  }

  /** Loki: the replaced card's physical body becomes Loki's Joker. */
  replaceCard(removed: CardId, withId: CardId): void {
    const i = this.indexOf(removed);
    this.idx.delete(removed);
    this.ids[i] = withId;
    this.idx.set(withId, i);
    this.paintThumb(i);
    const s = this.stack.indexOf(removed);
    if (s >= 0) this.stack[s] = withId;
  }

  /** Rebuilds the physical stack to mirror `draw` (top first), squared, then frozen. */
  setStack(draw: readonly CardId[], discard: readonly CardId[] = []): void {
    this.tweens.length = 0;
    this.scripted.clear();
    this.stack = [...draw];
    this.discards = [...discard];
    const inPlay = new Set([...draw, ...discard]);
    const n = draw.length;
    for (let i = 0; i < this.ids.length; i++) {
      const id = this.ids[i]!;
      if (!inPlay.has(id) && id !== this.activeId) this.hide(i);
    }
    draw.forEach((id, k) => {
      const i = this.indexOf(id);
      this.show(i);
      const sp = this.physics.stackPose(n - 1 - k, LAYOUT.deck, 0.12);
      this.physics.setPoseImmediate(i, sp.p, sp.q);
      this.physics.setMode(i, 'frozen');
    });
    discard.forEach((id, k) => {
      const i = this.indexOf(id);
      this.show(i);
      const sp = this.physics.stackPose(k, LAYOUT.discard, 0.8);
      sp.q.multiply(FLIP_Q);
      this.physics.setPoseImmediate(i, sp.p, sp.q);
      this.physics.setMode(i, 'frozen');
    });
  }

  private hide(i: number): void {
    this.hidden.add(i);
    this.physics.setMode(i, 'script');
    _p.set(0, -40 - i, 0);
    this.physics.setPoseImmediate(i, _p, _q.identity());
  }

  private show(i: number): void {
    this.hidden.delete(i);
  }

  // ---------------------------------------------------------------- input

  /** The pointer in NDC (−1…1, y up). */
  setPointer(ndcX: number, ndcY: number): void {
    this.pointer.set(ndcX, ndcY);
  }

  private rayToPlane(y: number, out: THREE.Vector3): boolean {
    _ndc.copy(this.pointer);
    _ray.setFromCamera(_ndc, this.camera);
    _plane.set(_up, -y);
    return _ray.ray.intersectPlane(_plane, out) !== null;
  }

  private overDeck(): boolean {
    if (!this.rayToPlane(this.physics.topOfStack(this.stack.length), _p)) return false;
    return Math.abs(_p.x - LAYOUT.deck.x) < CARD_W / 2 + 0.8 && Math.abs(_p.z - LAYOUT.deck.z) < CARD_L / 2 + 0.8;
  }

  /** The cursor over the canvas (SHUFFLE_SCENE §1): grab over the deck, grabbing while riffling or holding. */
  cursor(): string {
    if (!this.interactive) return 'default';
    if (this.mode === 'holding' || this.mode === 'riffleSplit') return 'grabbing';
    if (this.mode === 'wash') return this.pointerDown ? 'grabbing' : 'grab';
    if ((this.mode === 'idle' || this.mode === 'awaitDraw') && this.overDeck()) return 'grab';
    return 'default';
  }

  pointerPressed(): void {
    this.pointerDown = true;
    this.dragStart.copy(this.pointer);
    if (!this.interactive) return;
    if (this.mode === 'idle' && this.overDeck()) {
      this.mode = 'riffleSplit';
      this.riffleBy = 'drag';
    } else if (this.mode === 'awaitDraw' && this.overDeck()) {
      this.beginHold();
    } else if (this.mode === 'wash') {
      this.rayToPlane(0, this.pointerWorld);
      this.physics.setPalmTarget(this.pointerWorld.x, this.pointerWorld.z);
      this.physics.enablePalm(true);
      audio.play('table.wash');
    }
  }

  pointerReleased(): void {
    this.pointerDown = false;
    if (this.mode === 'riffleSplit' && this.autoRiffleT < 0) this.releaseRiffle();
    else if (this.mode === 'holding') this.releaseHold();
    else if (this.mode === 'wash') this.physics.enablePalm(false);
  }

  // ---------------------------------------------------------------- riffle (choreographed)

  setRiffleHooks(h: RiffleHooks): void {
    this.riffleHooks = h;
  }

  private ensureRiffle(): void {
    if (this.riffle || !this.riffleHooks) return;
    const before = [...this.stack];
    this.riffle = { cut: this.riffleHooks.cut(), order: before, split: 0, bend: 0, lastY: this.pointer.y, speed: 0 };
    for (const id of before) this.physics.setMode(this.indexOf(id), 'script');
  }

  private riffleCardPose(k: number, out: Pose): Pose {
    // k = index in the pre-riffle stack (0 = top). Packets move ±4.6 cm, tilt 0.22 rad, lift 0.6 cm.
    const r = this.riffle!;
    const cut = r.cut;
    const inTop = k < cut;
    const packetSize = inTop ? cut : r.order.length - cut;
    const kk = inTop ? k : k - cut;
    const slot = packetSize - 1 - kk;
    const side = inTop ? -1 : 1;
    const s = r.split;
    const tilt = 0.22 * s * side;
    out.p.set(LAYOUT.deck.x + side * 4.6 * s, 0.6 * s + CARD_T / 2 + slot * (CARD_T + 0.004) * (1 + 0.6 * s), LAYOUT.deck.z);
    out.q.setFromAxisAngle(_axis.set(0, 0, 1), tilt);
    // Inner edge down: offset along the tilt.
    out.p.y += Math.abs(Math.sin(tilt)) * CARD_W * 0.5;
    return out;
  }

  /** Riffle without dragging (button or R): split, bend and release on the demo's timeline. */
  autoRiffle(): void {
    if (this.mode !== 'idle') return;
    this.mode = 'riffleSplit';
    this.riffleBy = 'button';
    this.autoRiffleT = 0;
    this.events.emit('shuffleStart', { kind: 'riffle' });
  }

  private updateRiffleSplit(dt: number): void {
    this.ensureRiffle();
    const r = this.riffle;
    if (!r) return;
    if (this.autoRiffleT >= 0) {
      // SHUFFLE_SCENE §3: split over 0.32 s, bend from 0.3 s to 0.55 s, release at 0.62 s.
      this.autoRiffleT += dt;
      r.split = Math.min(1, this.autoRiffleT / 0.32);
      r.bend = Math.min(1, Math.max(0, (this.autoRiffleT - 0.3) / 0.25));
      r.speed = 2.5;
      if (this.autoRiffleT > 0.62) {
        this.autoRiffleT = -1;
        this.releaseRiffle();
        return;
      }
    } else {
      const dx = Math.abs(this.pointer.x - this.dragStart.x);
      const dy = this.dragStart.y - this.pointer.y;
      r.split = Math.min(1, r.split + (Math.min(1, dx * 6) - r.split) * 0.25 + 0.01);
      r.bend = Math.min(1, Math.max(0, dy * 5));
    }
    const vy = Math.abs(this.pointer.y - r.lastY);
    r.speed = r.speed * 0.9 + vy * 0.1 * 120;
    r.lastY = this.pointer.y;
    r.order.forEach((id, k) => {
      const i = this.indexOf(id);
      const ps = this.scripted.get(i) ?? pose();
      this.riffleCardPose(k, ps);
      this.scripted.set(i, ps);
      this.bends[i] = -0.05 * r.bend * r.split;
    });
  }

  /** Release: the GSR drop order, 12–30 ms per card by drag speed, 80 ms arcs, then the square-up. */
  private releaseRiffle(): void {
    const r = this.riffle;
    if (!r || r.split < 0.35 || !this.riffleHooks) {
      // Not enough of a split: snap back; the sim deck is untouched.
      if (r) this.squareTo(r.order, 0.18, () => (this.mode = 'idle'));
      else this.mode = 'idle';
      this.riffle = null;
      return;
    }
    this.mode = 'riffleDrop';
    if (this.riffleBy === 'drag') this.events.emit('shuffleStart', { kind: 'riffle' });
    const { result, order: newOrder } = this.riffleHooks.commit(r.cut);
    const interval = Math.max(12, Math.min(30, 30 - r.speed * 6)) / 1000;
    const cut = r.cut;
    const top = r.order.slice(0, cut);
    const bottom = r.order.slice(cut);
    let a = top.length;
    let b = bottom.length;
    const n = r.order.length;
    audio.play('table.riffle.burst');
    result.drops.forEach((d, k) => {
      const id = d === 'T' ? top[--a]! : bottom[--b]!;
      const i = this.indexOf(id);
      const from = this.riffleCardPose(r.order.indexOf(id), pose());
      const to = this.physics.stackPose(k, LAYOUT.deck, 0.5);
      this.addTween({ i, from, to, delay: k * interval, dur: 0.08, arc: 0.6, roll: 0, bendPeak: 0, ease: easeOut });
    });
    this.after(n * interval + 0.1, () => {
      this.riffle = null;
      this.squareTo(newOrder, 0.25, () => {
        this.mode = 'idle';
        this.events.emit('riffleDone', { cut });
      });
    });
    for (const id of r.order) this.bends[this.indexOf(id)] = 0;
  }

  /** Tweens every stack card to its exact slot for `order`, then freezes them there. */
  squareTo(order: readonly CardId[], dur: number, done?: () => void): void {
    const n = order.length;
    order.forEach((id, k) => {
      const i = this.indexOf(id);
      this.physics.setMode(i, 'script');
      const from = this.currentPose(i);
      const to = this.physics.stackPose(n - 1 - k, LAYOUT.deck);
      this.addTween({ i, from, to, delay: 0, dur, arc: 0, roll: 0, bendPeak: 0, ease: easeInOut });
    });
    this.after(dur + 0.02, () => {
      audio.play('table.snap');
      this.stack = [...order];
      order.forEach((id, k) => {
        const i = this.indexOf(id);
        const sp = this.physics.stackPose(n - 1 - k, LAYOUT.deck);
        this.scripted.delete(i);
        this.physics.setPoseImmediate(i, sp.p, sp.q);
        this.physics.setMode(i, 'frozen');
      });
      done?.();
    });
  }

  // ---------------------------------------------------------------- wash (true physics)

  /** Spills the deck into a loose, shallow spread, then hands it to physics (SHUFFLE_SCENE §3). */
  startWash(): void {
    if (this.mode !== 'idle') return;
    this.mode = 'busy';
    this.events.emit('shuffleStart', { kind: 'wash' });
    audio.play('table.slide');
    const n = this.stack.length;
    const spots = spillLayout(n, () => this.rng.next(), 0, 2);
    this.stack.forEach((id, k) => {
      const i = this.indexOf(id);
      this.physics.setMode(i, 'script');
      const from = this.currentPose(i);
      const sp = spots[k]!;
      const to = pose(new THREE.Vector3(sp.x, sp.y, sp.z), new THREE.Quaternion().setFromAxisAngle(_axis.set(0, 1, 0), sp.yaw));
      this.addTween({ i, from, to, delay: ((n - 1 - k) / n) * 0.35, dur: 0.32, arc: 1.5, roll: 0, bendPeak: 0.006, ease: easeOut });
    });
    this.after(0.72, () => {
      for (const id of this.stack) {
        const i = this.indexOf(id);
        this.scripted.delete(i);
        this.physics.setMode(i, 'dynamic');
      }
      this.physics.wakeAll();
      this.mode = 'wash';
    });
  }

  /** Gathers the spread back into a stack in `order` (the sim already washed): arcs of 3–5 cm, staggered. */
  gather(order: readonly CardId[], done?: () => void): void {
    if (this.mode !== 'wash') return;
    this.physics.enablePalm(false);
    this.mode = 'gather';
    audio.play('table.gather');
    const n = order.length;
    order.forEach((id, k) => {
      const i = this.indexOf(id);
      this.physics.setMode(i, 'script');
      const from = this.currentPose(i);
      const slot = n - 1 - k;
      const to = this.physics.stackPose(slot, LAYOUT.deck);
      this.addTween({ i, from, to, delay: (slot / n) * 0.5, dur: 0.45, arc: 3 + this.rng.next() * 2, roll: 0, bendPeak: 0.01, ease: easeInOut });
    });
    this.after(1.0, () => {
      this.squareTo(order, 0.12, () => {
        this.mode = 'idle';
        this.events.emit('gathered', {});
        done?.();
      });
    });
  }

  /** A card floats down onto the top of the stack over 0.9 s, tumbling in (RULES on a fresh profile, BIBLE §4.4). */
  placeOnTop(id: CardId, done?: () => void): void {
    const i = this.indexOf(id);
    this.show(i);
    this.physics.setMode(i, 'script');
    const n = this.stack.length;
    const to = this.physics.stackPose(n, LAYOUT.deck);
    const from = pose(new THREE.Vector3(LAYOUT.deck.x, 38, LAYOUT.deck.z + 6), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0.4, 0.2)));
    this.physics.setPoseImmediate(i, from.p, from.q);
    this.stack.unshift(id);
    audio.play('table.whoosh');
    this.addTween({
      i, from, to, delay: 0, dur: 0.9, arc: 0, roll: 0, bendPeak: 0.01, ease: easeOut,
      done: () => {
        audio.play('table.snap');
        this.scripted.delete(i);
        this.physics.setPoseImmediate(i, to.p, to.q);
        this.physics.setMode(i, 'frozen');
        done?.();
      },
    });
  }

  // ---------------------------------------------------------------- draw / flip

  enableDraw(): void {
    this.mode = 'awaitDraw';
  }

  private beginHold(): void {
    const id = this.stack[0];
    if (!id) return;
    const i = this.indexOf(id);
    this.mode = 'holding';
    this.physics.setMode(i, 'dynamic');
    this.physics.grabbed = i;
    this.physics.bodies[i]!.wakeUp();
    audio.play('table.slide');
  }

  private updateHold(): void {
    const i = this.physics.grabbed;
    if (i < 0) return;
    const y = this.physics.topOfStack(this.stack.length) + 2.2;
    if (this.rayToPlane(y, this.pointerWorld)) {
      this.physics.grabTarget.lerp(this.pointerWorld, 0.35);
      if (this.physics.grabTarget.lengthSq() === 0) this.physics.grabTarget.copy(this.pointerWorld);
    }
  }

  private releaseHold(): void {
    const i = this.physics.grabbed;
    this.physics.grabbed = -1;
    if (i < 0) return;
    const id = this.ids[i]!;
    const t = this.physics.bodies[i]!.translation();
    // More than 9 cm from the deck (or a flick) draws; the farther of the card and the release point.
    let d = Math.hypot(t.x - LAYOUT.deck.x, t.z - LAYOUT.deck.z);
    if (this.rayToPlane(this.physics.topOfStack(this.stack.length) + 2.2, this.pointerWorld)) {
      d = Math.max(d, Math.hypot(this.pointerWorld.x - LAYOUT.deck.x, this.pointerWorld.z - LAYOUT.deck.z));
    }
    if (d < 9) {
      this.mode = 'awaitDraw';
      this.physics.setMode(i, 'script');
      const to = this.physics.stackPose(this.stack.length - 1, LAYOUT.deck);
      this.events.emit('putBack', {});
      this.addTween({
        i, from: this.currentPose(i), to, delay: 0, dur: 0.25, arc: 1, roll: 0, bendPeak: 0, ease: easeInOut,
        done: () => {
          this.scripted.delete(i);
          this.physics.setPoseImmediate(i, to.p, to.q);
          this.physics.setMode(i, 'frozen');
        },
      });
      return;
    }
    this.stack.shift();
    this.events.emit('drawn', { id });
    this.flipToReveal(id, 0.7);
  }

  /** Draws the top card as if dragged off and let go (debug and e2e): the same flip, the same events. */
  drawTop(): CardId | null {
    const id = this.stack[0];
    if (!id || this.mode !== 'awaitDraw') return null;
    this.stack.shift();
    this.events.emit('drawn', { id });
    this.flipToReveal(id, 0.7);
    return id;
  }

  /** Scripted: lift, roll π about the long axis, land face-up at the reveal spot (arc 6 cm; 0.7 s by hand, 0.62 s auto). */
  flipToReveal(id: CardId, dur = 0.62, onDone?: () => void): void {
    const i = this.indexOf(id);
    this.mode = 'busy';
    this.physics.setMode(i, 'script');
    this.setActive(id);
    const from = this.currentPose(i);
    const yaw = faceOrientation(id) === 'landscape' ? Math.PI / 2 : 0;
    const to = pose(new THREE.Vector3(LAYOUT.reveal.x, CARD_T / 2 + 0.02, LAYOUT.reveal.z), new THREE.Quaternion().setFromAxisAngle(_up, yaw));
    audio.play('table.flip');
    this.addTween({
      i, from, to, delay: 0, dur, arc: 6, roll: Math.PI, bendPeak: 0.012, ease: easeInOut,
      done: () => {
        this.mode = 'idle';
        const holo = this.holoOf(id);
        if (holo) {
          this.holoT = 0;
          audio.play('table.holo');
        }
        this.events.emit('revealed', { id, holo });
        onDone?.();
      },
    });
  }

  /** The auto-flow: the next card slides off the deck and flips by itself (0.62 s). */
  autoReveal(id: CardId, onDone?: () => void): void {
    if (this.stack[0] === id) this.stack.shift();
    else this.stack = this.stack.filter((c) => c !== id);
    this.flipToReveal(id, 0.62, onDone);
  }

  private setActive(id: CardId): void {
    this.activeId = id;
    this.activeIndex = this.indexOf(id);
    this.active.setFace(this.face(id));
    this.active.restoreFaceMaterial();
    this.active.holo.t.value = -1;
    this.active.holo.shimmer.value = this.holoOf(id) ? 1 : 0;
    this.holoT = -1;
    this.active.mesh.visible = true;
  }

  /** Forgets the active card (a new run). */
  clearActive(): void {
    this.active.mesh.visible = false;
    this.activeId = null;
    this.activeIndex = -1;
  }

  /** The active card's pose in world space (for the portal and the dive). */
  activePose(out: Pose): Pose {
    if (this.activeIndex < 0) return out;
    return this.physics.renderPose(this.activeIndex, 1, out);
  }

  /** The active card's final resting world matrix (reveal spot, face up), for solving the dive. */
  restingMatrix(id: CardId, out: THREE.Matrix4): THREE.Matrix4 {
    const yaw = faceOrientation(id) === 'landscape' ? Math.PI / 2 : 0;
    const q = new THREE.Quaternion().setFromAxisAngle(_up, yaw).multiply(FLIP_Q);
    return out.compose(new THREE.Vector3(LAYOUT.reveal.x, CARD_T / 2 + 0.02, LAYOUT.reveal.z), q, new THREE.Vector3(1, 1, 1));
  }

  /** Bakes a cleared level's face-sized snapshot onto the card's layer, so the discard pile shows the level (P2-T12). */
  bakeSnapshot(id: CardId, snapshot: FaceImage | null): void {
    this.deckMesh.paintLayer(this.indexOf(id), snapshot ?? this.face(id));
  }

  /** Tosses the active card onto the discard pile with real physics, mostly yaw spin, so it lands face-up. */
  discardActive(onDone?: () => void): void {
    const id = this.activeId;
    if (!id) {
      onDone?.();
      return;
    }
    const i = this.activeIndex;
    this.active.mesh.visible = false;
    this.activeId = null;
    this.activeIndex = -1;
    this.physics.setMode(i, 'dynamic');
    this.physics.autoFreeze.add(i);
    const b = this.physics.bodies[i]!;
    const t = b.translation();
    const dx = LAYOUT.discard.x - t.x + this.rng.range(-1.5, 1.5);
    const dz = LAYOUT.discard.z - t.z + this.rng.range(-1.5, 1.5);
    b.setLinvel({ x: dx * 3.4, y: 105, z: dz * 3.4 }, true);
    b.setAngvel({ x: this.rng.range(-0.4, 0.4), y: this.rng.range(-5, 5), z: this.rng.range(-0.4, 0.4) }, true);
    audio.play('table.discard');
    this.discards.push(id);
    this.events.emit('discarded', { id });
    this.after(0.9, () => onDone?.());
  }

  /**
   * A run is over (P2-T12): every card in `order` arcs back into one squared stack, its own face repainted (the
   * miniatures baked on the discards go, holo rolls change with the new deck). Hidden cards rise from under the felt.
   */
  gatherAll(order: readonly CardId[], done?: () => void): void {
    this.clearActive();
    this.tweens.length = 0;
    this.mode = 'busy';
    for (let i = 0; i < this.ids.length; i++) this.paintThumb(i);
    audio.play('table.gather');
    const n = order.length;
    order.forEach((id, k) => {
      const i = this.indexOf(id);
      this.show(i);
      this.physics.setMode(i, 'script');
      const from = this.currentPose(i);
      const slot = n - 1 - k;
      const to = this.physics.stackPose(slot, LAYOUT.deck);
      this.addTween({ i, from, to, delay: (slot / n) * 0.5, dur: 0.5, arc: 3 + this.rng.next() * 2, roll: 0, bendPeak: 0.01, ease: easeInOut });
    });
    this.after(1.05, () => {
      this.setStack(order);
      this.mode = 'idle';
      audio.play('table.snap');
      done?.();
    });
  }

  // ---------------------------------------------------------------- tweens and timers

  private addTween(t: Omit<Tween, 't'>): void {
    this.tweens.push({ ...t, t: 0 });
  }

  /** Runs `fn` after `seconds` of table time (Space-hold speeds it ×3 with the rest of the table). */
  after(seconds: number, fn: () => void): void {
    this.addTween({ i: -1, from: pose(), to: pose(), delay: seconds, dur: 0.01, arc: 0, roll: 0, bendPeak: 0, ease: linear, done: fn });
  }

  private currentPose(i: number): Pose {
    const s = this.scripted.get(i);
    if (s) return pose(s.p.clone(), s.q.clone());
    const c = this.physics.curr[i]!;
    return pose(c.p.clone(), c.q.clone());
  }

  private updateTweens(dt: number): void {
    for (let k = this.tweens.length - 1; k >= 0; k--) {
      const tw = this.tweens[k];
      if (!tw) continue;
      if (tw.delay > 0) {
        tw.delay -= dt;
        if (tw.delay > 0) continue;
      }
      tw.t = Math.min(1, tw.t + dt / Math.max(1e-4, tw.dur));
      if (tw.i >= 0) {
        const e = tw.ease(tw.t);
        const ps = this.scripted.get(tw.i) ?? pose();
        ps.p.lerpVectors(tw.from.p, tw.to.p, e);
        ps.p.y += Math.sin(Math.PI * e) * tw.arc;
        ps.q.slerpQuaternions(tw.from.q, tw.to.q, e);
        if (tw.roll) {
          // Roll about the card's own long axis, finishing exactly face-up.
          _q2.setFromAxisAngle(_axis.set(0, 0, 1), tw.roll * e);
          ps.q.multiply(_q2);
        }
        this.scripted.set(tw.i, ps);
        this.bends[tw.i] = tw.bendPeak * Math.sin(Math.PI * e);
      }
      if (tw.t >= 1) {
        const at = this.tweens.indexOf(tw);
        if (at >= 0) this.tweens.splice(at, 1);
        tw.done?.();
      }
    }
  }

  // ---------------------------------------------------------------- frame

  /**
   * One fixed 120 Hz tick: exactly one world step. `speed` is the Space-hold ×3 (DESIGN_BIBLE §2.2): it runs the
   * choreography faster; the physics still steps once per tick.
   */
  tick(dt: number, speed = 1): void {
    const sdt = dt * speed;
    this.time += dt;
    if (this.mode === 'riffleSplit' && (this.pointerDown || this.autoRiffleT >= 0)) this.updateRiffleSplit(sdt);
    if (this.mode === 'holding') this.updateHold();
    if (this.mode === 'wash' && this.pointerDown && this.rayToPlane(0, this.pointerWorld)) {
      this.physics.setPalmTarget(this.pointerWorld.x, this.pointerWorld.z);
    }
    this.updateTweens(sdt);
    for (const [i, ps] of this.scripted) this.physics.drive(i, ps.p, ps.q);
    this.physics.step();
    // Scripted poses are authoritative for rendering this tick.
    for (const [i, ps] of this.scripted) {
      this.physics.curr[i]!.p.copy(ps.p);
      this.physics.curr[i]!.q.copy(ps.q);
    }
    // Release scripted cards whose tweens finished and that are dynamic again.
    for (const i of this.scripted.keys()) if (this.physics.modes[i] !== 'script') this.scripted.delete(i);
    if (this.holoT >= 0) {
      this.holoT += sdt / HOLO_SWEEP_S;
      this.active.holo.t.value = this.holoT <= 1 ? this.holoT : -1;
      if (this.holoT > 1) this.holoT = -1;
    }
    this.active.holo.time.value = this.time;
  }

  /** Per frame: interpolated instance transforms, flicker, the camera's drift toward the cursor. */
  update(alpha: number, realDt: number): void {
    this.parlor.update(this.time, realDt);
    const n = this.ids.length;
    for (let i = 0; i < n; i++) {
      const visible = !this.hidden.has(i) && i !== this.activeIndex;
      this.physics.renderPose(i, alpha, this.rp);
      const flutterBend = Math.min(0.02, this.physics.flutter[i]! / 12000);
      this.deckMesh.setInstance(i, this.rp.p, this.rp.q, this.bends[i]! + flutterBend, visible);
    }
    this.deckMesh.commit();
    if (this.activeIndex >= 0) {
      this.physics.renderPose(this.activeIndex, alpha, this.rp);
      this.active.mesh.position.copy(this.rp.p);
      this.active.mesh.quaternion.copy(this.rp.q);
      this.active.bend.value = this.bends[this.activeIndex]!;
    }
    if (this.cameraOverride) this.cameraOverride(this.camera);
    else {
      // SHUFFLE_SCENE §1: the camera eases toward the cursor, ±2.2 in x and ±1.2 in y, at 2.5/s.
      const k = 1 - Math.exp(-realDt * 2.5);
      const tx = this.camBase.x + this.pointer.x * 2.2;
      const ty = this.camBase.y + this.pointer.y * 1.2;
      this.camera.position.x += (tx - this.camera.position.x) * k;
      this.camera.position.y += (ty - this.camera.position.y) * k;
      this.camera.position.z += (this.camBase.z - this.camera.position.z) * k;
      this.camera.lookAt(this.camLook);
    }
  }

  /** The default camera pose (the dive starts from here). */
  defaultCamera(out: THREE.PerspectiveCamera): void {
    out.position.copy(this.camBase);
    out.fov = 40;
    out.lookAt(this.camLook);
    out.updateProjectionMatrix();
  }

  get busy(): boolean {
    return this.tweens.length > 0;
  }

  /** The debug state's table part. */
  perf(): { awakeBodies: number; rescuedBodies: number } {
    return { awakeBodies: this.physics.awakeCount(), rescuedBodies: this.physics.rescued };
  }
}
