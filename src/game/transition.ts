/**
 * The table ↔ level transition (ARCHITECTURE §6; DESIGN_BIBLE §4.2): v1's screen-space portal on the drawn card,
 * the demo's `DiveDirector`, the ≈ 0.3 s 4×4 Bayer dissolve of the Phaser canvas over the table's, and the level
 * frame the portal shows. The director runs on sim ticks (Space-hold speeds it); each frame applies its pose.
 */
import * as THREE from 'three';
import { GRID_H, GRID_W } from '../core/scaler.ts';
import { DiveDirector } from '../table/director.ts';
import { createPortalFace, diveEndPose, diveFocus, type CamPose, type PortalFace } from '../table/portal.ts';
import type { TableScene } from '../table/TableScene.ts';

/** The dive's end FOV (DESIGN_BIBLE §4.2: 40° → 20°). */
const LEVEL_FOV = 20;

/** A 640×360 copy of the Phaser canvas, as the portal's level target (display-ready sRGB bytes). */
export class LevelFrame {
  readonly canvas = document.createElement('canvas');
  readonly texture: THREE.CanvasTexture;
  private readonly g: CanvasRenderingContext2D;

  constructor() {
    this.canvas.width = GRID_W;
    this.canvas.height = GRID_H;
    this.g = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.NoColorSpace;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
  }

  /** Copies the WebGL canvas: call in the same task as the Phaser render (its drawing buffer is not preserved). */
  capture(src: HTMLCanvasElement): void {
    this.g.imageSmoothingEnabled = false;
    this.g.clearRect(0, 0, GRID_W, GRID_H);
    this.g.drawImage(src, 0, 0, GRID_W, GRID_H);
    this.texture.needsUpdate = true;
  }
}

/** Drives the camera and the portal for a dive in or a pull-out. */
export class Portal {
  private readonly director = new DiveDirector();
  private face: PortalFace | null = null;
  private readonly from: CamPose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 40 };
  private readonly end: CamPose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: LEVEL_FOV };
  private readonly focus = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly home = new THREE.PerspectiveCamera();
  /** The render interpolation alpha for this frame (set before the table renders). */
  alpha = 1;

  constructor(private readonly table: TableScene) {}

  get active(): boolean {
    return this.director.active;
  }

  /** The active card's face becomes the portal onto `frame`; the camera dives into it. `world`: the card's rest pose. */
  dive(world: THREE.Matrix4, frame: LevelFrame, seconds: number, done: () => void): void {
    const cam = this.table.camera;
    this.from.p.copy(cam.position);
    this.from.q.copy(cam.quaternion);
    this.from.fov = cam.fov;
    this.solve(world);
    this.install(frame);
    this.director.begin('in', this.from, this.end, this.focus, seconds, done);
    this.table.cameraOverride = (c) => {
      const e = this.director.progress(this.alpha);
      this.face?.setProgress(e);
      this.director.apply(e, c);
    };
  }

  /** The reverse: from the dive's end pose back to the table's resting camera; the window dithers into the face. */
  pullOut(world: THREE.Matrix4, frame: LevelFrame, seconds: number, done: () => void): void {
    this.solve(world);
    this.table.defaultCamera(this.home);
    this.from.p.copy(this.home.position);
    this.from.q.copy(this.home.quaternion);
    this.from.fov = this.home.fov;
    this.install(frame);
    this.face?.setProgress(1);
    this.director.begin('out', this.end, this.from, this.focus, seconds, () => {
      this.release();
      done();
    });
    this.table.cameraOverride = (c) => {
      const e = this.director.progress(this.alpha);
      this.face?.setProgress(1 - e);
      this.director.apply(e, c);
    };
  }

  /** Holds the camera at the dive's end (the level is showing; three is hidden). */
  hold(): void {
    this.table.cameraOverride = (c) => this.director.apply(1, c);
  }

  /** One sim tick of the move (`speed`: Space-hold ×3). */
  tick(dt: number, speed: number): void {
    this.director.tick(dt, speed);
  }

  /** Back to the card's own face and the free camera. */
  release(): void {
    this.table.active.restoreFaceMaterial();
    this.face?.dispose();
    this.face = null;
    this.table.cameraOverride = null;
  }

  private solve(world: THREE.Matrix4): void {
    this.m.copy(world);
    diveEndPose(this.m, LEVEL_FOV, GRID_W / GRID_H, this.end);
    diveFocus(this.m, this.focus);
  }

  private install(frame: LevelFrame): void {
    this.face?.dispose();
    this.face = createPortalFace(this.table.active);
    this.face.setTarget(frame.texture, 0);
    this.table.active.setFaceMaterial(this.face.material);
  }
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let masks: string[] | null = null;

/** 17 tiny 4×4 masks: level k shows the pixels whose Bayer rank is below k. */
function bayerMasks(): string[] {
  if (masks) return masks;
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const g = c.getContext('2d')!;
  masks = [];
  for (let k = 0; k <= 16; k++) {
    g.clearRect(0, 0, 4, 4);
    g.fillStyle = '#000';
    for (let i = 0; i < 16; i++) if (BAYER4[i]! < k) g.fillRect(i % 4, Math.floor(i / 4), 1, 1);
    masks.push(c.toDataURL());
  }
  return masks;
}

/**
 * The handover dissolve (ARCHITECTURE §6.3): `t` 0 → 1 reveals `el` through a 4×4 Bayer mask on the 640×360 grid
 * (`scale` = CSS px per grid px). `null` clears the mask.
 */
export function setDissolve(el: HTMLElement, t: number | null, scale: number): void {
  const s = el.style as CSSStyleDeclaration & { webkitMaskImage?: string; webkitMaskSize?: string };
  if (t === null || t >= 1) {
    s.maskImage = s.webkitMaskImage = '';
    return;
  }
  const url = `url(${bayerMasks()[Math.max(0, Math.min(16, Math.floor(t * 17)))]!})`;
  const size = `${4 * scale}px ${4 * scale}px`;
  s.maskImage = s.webkitMaskImage = url;
  s.maskSize = s.webkitMaskSize = size;
  s.maskRepeat = 'repeat';
}
