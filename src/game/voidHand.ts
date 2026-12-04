/**
 * The Void hand's table stub (DESIGN_BIBLE §4.6; ARCHITECTURE §4.1 `VOID_TRANSITION`, `VOID_REVEAL`): until VOID
 * registers `void.deal` and `god.reveal` (src/table/sequences.ts), four face-down cards slide out from the Dealer's
 * side of the felt; each Void reveal flips the next one onto the reveal spot as the drawn card (the dive's portal
 * needs it), and a cleared one returns face-up to its slot showing its miniature. Presentation only: the order is
 * the sim's (`run.voidOrder`, the `void` stream).
 */
import * as THREE from 'three';
import type { VoidCardId } from '../schema/index.ts';
import { midnightBack } from '../table/cards/backArt.ts';
import { ActiveCardMesh, type FaceImage } from '../table/cards/deckMesh.ts';
import { CARD_T } from '../table/cards/geometry.ts';
import { paintFace } from '../table/faces.ts';
import type { TableScene } from '../table/TableScene.ts';

const Y = CARD_T / 2 + 0.02;
/** The four slots (landscape cards, yawed 90°), a row on the Dealer's side of the felt. */
const SLOTS = [-14.4, -4.8, 4.8, 14.4].map((x) => new THREE.Vector3(x, Y, -10));
const FROM = new THREE.Vector3(0, Y + 0.5, -34);
const YAW = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);

interface Move {
  mesh: THREE.Mesh;
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  q0: THREE.Quaternion;
  q1: THREE.Quaternion;
  t: number;
  delay: number;
  dur: number;
  arc: number;
  done?: () => void;
}

const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class VoidHand {
  private readonly cards: ActiveCardMesh[] = [];
  private moves: Move[] = [];

  constructor(private readonly table: TableScene) {}

  /** Deals four face-down cards from the Dealer, `each` seconds apart; `done` once the last one lands. */
  deal(each: number, done: () => void): void {
    this.clear();
    const back = midnightBack();
    SLOTS.forEach((slot, k) => {
      const c = new ActiveCardMesh(back);
      c.mesh.visible = true;
      c.mesh.position.copy(FROM);
      c.mesh.quaternion.copy(YAW);
      this.table.scene.add(c.mesh);
      this.cards.push(c);
      const last = k === SLOTS.length - 1;
      this.moves.push({
        mesh: c.mesh, p0: FROM.clone(), p1: slot.clone(), q0: YAW.clone(), q1: YAW.clone(), t: 0, delay: k * each, dur: 0.45, arc: 1.5,
        ...(last ? { done } : {}),
      });
    });
  }

  /**
   * Flips Void card `k` (face-down in its slot) onto the reveal spot as the drawn card (`world`: its rest pose),
   * over `seconds`; the table's active card mesh carries it from then on (the portal dives into it).
   */
  reveal(k: number, id: VoidCardId, world: THREE.Matrix4, seconds: number, done: () => void): void {
    const stub = this.cards[k];
    const a = this.table.active;
    a.setFace(paintFace(id));
    a.restoreFaceMaterial();
    a.holo.shimmer.value = 0;
    a.holo.t.value = -1;
    const p1 = new THREE.Vector3();
    const q1 = new THREE.Quaternion();
    world.decompose(p1, q1, new THREE.Vector3());
    const p0 = stub ? stub.mesh.position.clone() : FROM.clone();
    const q0 = stub ? stub.mesh.quaternion.clone() : YAW.clone();
    if (stub) stub.mesh.visible = false;
    a.mesh.position.copy(p0);
    a.mesh.quaternion.copy(q0);
    a.mesh.visible = true;
    this.moves.push({ mesh: a.mesh, p0, p1, q0, q1, t: 0, delay: 0, dur: seconds, arc: 6, done });
  }

  /** A cleared Void card goes back to its slot face-up, showing its miniature; the drawn-card mesh is hidden. */
  setAside(k: number, face: FaceImage | null): void {
    this.table.active.mesh.visible = false;
    const c = this.cards[k];
    if (!c) return;
    if (face) c.setFace(face);
    c.mesh.position.copy(SLOTS[k]!);
    c.mesh.quaternion.copy(YAW).multiply(FLIP);
    c.mesh.visible = true;
  }

  /** One table tick (`dt` already scaled by Space-hold). */
  tick(dt: number): void {
    for (const m of [...this.moves]) {
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }
      m.t = Math.min(1, m.t + dt / m.dur);
      const e = m.arc > 2 ? easeInOut(m.t) : easeOut(m.t);
      m.mesh.position.lerpVectors(m.p0, m.p1, e);
      m.mesh.position.y += Math.sin(Math.PI * e) * m.arc;
      m.mesh.quaternion.slerpQuaternions(m.q0, m.q1, e);
      if (m.t >= 1) {
        this.moves = this.moves.filter((x) => x !== m);
        m.done?.();
      }
    }
  }

  /** Removes the stub cards (a new run). */
  clear(): void {
    for (const c of this.cards) this.table.scene.remove(c.mesh);
    this.cards.length = 0;
    this.moves = [];
    this.table.active.mesh.visible = false;
  }
}
