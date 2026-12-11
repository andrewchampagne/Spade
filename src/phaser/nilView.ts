/**
 * Nil in the level view (DESIGN_BIBLE §2.1, §3.3): the `nil` atlas frame `${clip}/${frame}` the sim picked, flipped
 * by facing, placed at the interpolated-then-snapped feet (48×60 frames, the feet on row 52). Hurt: a white flash and
 * a 1-px chromatic split; i-frames blink; the potion and Death Defiance show a gilt rim; the dash leaves three
 * afterimages, steel fading to ink; a hazard respawn fades the screen.
 * P3-AN-T03 (the user, 2026-12-06: "give a visual upgrade to nil as well"): the scarf's two tails are live, verlet
 * chains pinned at the knot in each frame's anchors (`nilAnchors`), drawn in whole pixels with an ink outline over the
 * cloak (the scarf is his outermost layer), trailing his motion and frozen in hit-stop. The ember eye glows in the dark of his face, brighter on a swing.
 * 2026-12-08 (the user: "change her hair so its more flowing like mikasa from aot"): the hair's three locks are painted in the
 * frame and carry on as live strands (`nilHair.ts`) from their tips: the same chain-and-pin scheme as the scarf, with its
 * own light (the cloak's ramp), streaming opposite his motion, lifting in a fall, frozen in hit-stop, mirrored with facing
 * and the God's Flip.
 * 2026-12-11 (the user: "a devilish voidly glow on nil"): unleashed (`voidK` > 0, set by the scene from the void bar's
 * state), the body takes a violet tint, the rim burns steady lavender (no blink) and a soft violet halo breathes round
 * the silhouette; `eyeAt` and `headAt` (this frame's, px) let `voidRage.ts` set his eyes and horns alight.
 * Reads the sim only.
 */
import Phaser from 'phaser';
import { NIL_FRAME, nilAnchors } from '../content/core/nilRig.ts';
import { NIL as NIL_PALETTE } from '../content/palettes.ts';
import type { NilState } from '../sim/level/nil.ts';
import type { PlayerState } from '../sim/platformer/controller.ts';
import { NIL, NIL_CLIPS } from '../sim/tuning.ts';
import { HairTone, hairKeyX, hairKeyY, NilHair } from './nilHair.ts';
import { nilLook, nilSheetKey, type NilLook } from './nilLook.ts';

const GHOSTS = 3;
/** Render frames between afterimages. */
const GHOST_GAP = 3;
/** Steel, cloak, deep cloak: the afterimages cool as they fall behind. */
const GHOST_TINT = [0x8f8aa8, 0x3e3a48, 0x2b2834] as const;
const GHOST_ALPHA = [0.55, 0.38, 0.2] as const;
/** Unleashed: the body's tint, the rim (voidFire's pale) and the halo (voidFire's mid), from VOID (`palettes.ts`). */
const VOID_BODY = 0xa890e0;
const VOID_RIM = 0xe6b3ff;
const VOID_HALO = 0xb04cff;
/** The halo's offsets: two pixels out on the axes, one on the diagonals. */
const HALO_AT = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
/** The origin at the feet, upright and under the God's Flip (the frame mirrored about its feet row). */
const OY = NIL_FRAME.feet / NIL_FRAME.h;
const OY_FLIP = (NIL_FRAME.h - NIL_FRAME.feet) / NIL_FRAME.h;

const hex = (c: string): number => parseInt(c.slice(1), 16);
const INK = hex(NIL_PALETTE.ramps['outline']![0]!);
const [SCARF_DARK, SCARF_MID] = NIL_PALETTE.ramps['scarf']!.map(hex) as [number, number, number];
const EMBER = NIL_PALETTE.ramps['ember']!;
/** The hair's three tones (shadow, body, light): the cloak's ramp, as the painted locks use. */
const HAIR_TONES = NIL_PALETTE.ramps['cloak']!.map(hex) as [number, number, number];

/** The head's radius² (px): the scarf passes behind the head. */
const HOOD_R2 = 5.6 * 5.6;
/** The skull's radius² (px): the hair's strands pass behind it (the frame paints the head). */
const SKULL_R2 = 4.9 * 4.9;
/** The scarf's physics step (s) and the most steps one render frame may take. */
const STEP = 1 / 120;
const MAX_STEPS = 8;

interface Link {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

/** One tail of the scarf: a verlet chain pinned at the knot (point 0), each link at most `seg` px from the last. */
class Tail {
  private pts: Link[] = [];

  constructor(
    readonly links: number,
    readonly seg: number,
    private readonly phase: number,
    /** Width 2 for this many links from the knot (the shadow row under them), then 1. */
    readonly wide: number,
  ) {}

  get points(): readonly Link[] {
    return this.pts;
  }

  reset(x: number, y: number, back: number, down: number): void {
    this.pts = Array.from({ length: this.links + 1 }, (_, i) => {
      const px = x + back * i * this.seg * 0.7;
      const py = y + down * i * this.seg * 0.7;
      return { x: px, y: py, ox: px, oy: py };
    });
  }

  /** Holds the head on the knot between steps (drawing only; the chain's motion is untouched). */
  pin(x: number, y: number): void {
    const head = this.pts[0];
    if (!head) return;
    head.x = x;
    head.y = y;
  }

  /** `back`: −facing (the trail side); `down`: gravity's sign; `speed`: the knot's speed (×100 px/s). */
  step(x: number, y: number, back: number, down: number, t: number, speed: number): void {
    const n = this.links;
    const head = this.pts[0]!;
    head.ox = head.x;
    head.oy = head.y;
    head.x = x;
    head.y = y;
    for (let i = 1; i <= n; i++) {
      const p = this.pts[i]!;
      const k = i / n;
      const vx = (p.x - p.ox) * 0.9;
      const vy = (p.y - p.oy) * 0.9;
      p.ox = p.x;
      p.oy = p.y;
      // A breath of wind toward the back (the tails never hang through him) and a flutter that grows with speed.
      const flutter = Math.sin(t * 9 + this.phase + i * 0.85) * 0.05 * k * Math.min(1.6, 0.45 + speed);
      p.x += vx + back * 0.034 * k;
      p.y += vy + down * 0.028 + flutter;
    }
    for (let it = 0; it < 3; it++)
      for (let i = 1; i <= n; i++) {
        const a = this.pts[i - 1]!;
        const b = this.pts[i]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > this.seg) {
          const s = this.seg / d;
          b.x = a.x + dx * s;
          b.y = a.y + dy * s;
        }
      }
  }
}

/** The pixels of a line (Bresenham), both ends included. */
function linePx(x0: number, y0: number, x1: number, y1: number, put: (x: number, y: number) => void): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    put(x0, y0);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** The ember eye's halo: a small additive disc (VFX, drawn once). */
function glowTexture(scene: Phaser.Scene): string {
  const key = 'fx-nil-eye';
  if (scene.textures.exists(key)) return key;
  const S = 7;
  const tex = scene.textures.createCanvas(key, S, S);
  if (!tex) return key;
  const g = tex.getContext();
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2);
      const a = Math.max(0, 1 - d / (S / 2)) ** 1.6;
      if (a <= 0.02) continue;
      // Quantised to four steps (no smooth gradients on the pixel grid).
      g.fillStyle = d < 1 ? EMBER[1]! : EMBER[0]!;
      g.globalAlpha = Math.ceil(a * 4) / 4;
      g.fillRect(x, y, 1, 1);
    }
  tex.refresh();
  return key;
}

export class NilView {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly real: boolean;
  private readonly ghosts: Phaser.GameObjects.Sprite[] = [];
  private readonly aura: Phaser.GameObjects.Sprite[] = [];
  /** The void form's soft halo (additive silhouettes round him). */
  private readonly halo: Phaser.GameObjects.Sprite[] = [];
  private readonly split: Phaser.GameObjects.Sprite[] = [];
  private readonly fade: Phaser.GameObjects.Rectangle;
  private readonly scarf: Phaser.GameObjects.Graphics;
  private readonly hairGfx: Phaser.GameObjects.Graphics;
  /** The head he wears now (the Settings row): its sheet, its anchors and its live ribbon. */
  private look: NilLook = nilLook();
  private hair = new NilHair(this.look);
  private readonly glow: Phaser.GameObjects.Image;
  private readonly tails = [new Tail(6, 2.2, 0, 3), new Tail(4, 2.1, 2.4, 0)];
  private trail: { x: number; y: number; frame: string; flip: boolean; inv: boolean }[] = [];
  private ghostLife = 0;
  private t = 0;
  private acc = 0;
  private knot: { x: number; y: number } | null = null;
  /** The knot where the scarf last stepped. */
  private stepped: { x: number; y: number } | null = null;
  private glowA = 0;
  /** 0–1: how far the void has taken him (the scene sets it each frame from the void bar's state). */
  voidK = 0;
  /** This frame's eye and head centre (px), or null while he is not whole; his facing. */
  eyeAt: { x: number; y: number } | null = null;
  headAt: { x: number; y: number } | null = null;
  facing: 1 | -1 = 1;

  constructor(scene: Phaser.Scene, placeholder: string) {
    this.real = scene.textures.exists(nilSheetKey(this.look));
    const key = this.real ? nilSheetKey(this.look) : placeholder;
    const first = this.real ? 'idle/0' : undefined;
    const make = (depth: number): Phaser.GameObjects.Sprite => scene.add.sprite(0, 0, key, first).setOrigin(0.5, this.real ? OY : 1).setDepth(depth).setVisible(false);
    for (let i = 0; i < GHOSTS; i++) this.ghosts.push(make(59).setTintFill(GHOST_TINT[i]!));
    for (let i = 0; i < 4; i++) this.aura.push(make(59).setTintFill(0xf0d38a));
    for (let i = 0; i < HALO_AT.length; i++) this.halo.push(make(58.9).setTintFill(VOID_HALO).setBlendMode(Phaser.BlendModes.ADD));
    this.split.push(make(61).setTintFill(0xff3a3a).setBlendMode(Phaser.BlendModes.ADD), make(61).setTintFill(0x3affff).setBlendMode(Phaser.BlendModes.ADD));
    // Behind Nil (his sprite is 60): the hair never covers his body, his weapon or the scarf.
    this.hairGfx = scene.add.graphics().setDepth(59.8);
    this.scarf = scene.add.graphics().setDepth(60.5);
    this.glow = scene.add.image(0, 0, glowTexture(scene)).setDepth(61).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.sprite = make(60).setVisible(true);
    this.fade = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x0d0a10, 1).setOrigin(0).setScrollFactor(0).setDepth(125).setAlpha(0);
  }

  /** x = Nil's centre, feet = his feet (px, already snapped); `hitstop` freezes the scarf with the world. */
  update(n: NilState, p: PlayerState, x: number, feet: number, dt: number, hitstop = 0): void {
    this.applyLook(nilLook());
    this.t += dt;
    const index = Math.min(n.frame, NIL_CLIPS[n.clip].frames - 1);
    const frame = `${n.clip}/${index}`;
    const flip = p.facing < 0;
    const s = this.sprite;
    // The God's Flip (P2-T08): upside down, hanging from the body's top (its "feet" under inverted gravity).
    const inv = p.grav < 0;
    const y = inv ? feet - Math.round((p.h / 32) * 16) : feet;
    const place = (o: Phaser.GameObjects.Sprite, dx: number, dy: number, fr: string, fl: boolean, iv: boolean): void => {
      o.setOrigin(0.5, this.real ? (iv ? OY_FLIP : OY) : iv ? 0 : 1).setFlipY(iv).setFlipX(fl).setPosition(dx, dy);
      if (this.real) o.setFrame(fr);
    };
    place(s, x, y, frame, flip, inv);

    // Visibility: i-frames blink; hidden in the dark half of a hazard fade; gone once the shatter has played.
    let visible = p.iframes === 0 || Math.floor(p.iframes / 6) % 2 === 0;
    const half = Math.floor(NIL.hazardFade / 2);
    if (n.phase === 'respawn') visible = n.phaseTick < 4 || n.phaseTick >= half;
    if (n.phase === 'dead') visible = n.phaseTick < NIL_CLIPS.death.frames * NIL_CLIPS.death.ticks;
    s.setVisible(visible);

    // Hurt: white flash, chromatic split. Unleashed: the void's violet.
    const voidOn = this.voidK > 0.02 && this.real;
    if (n.flash > 0) s.setTintFill(0xffffff);
    else if (voidOn) s.setTint(VOID_BODY);
    else s.clearTint();
    this.split.forEach((c, i) => {
      c.setVisible(visible && n.flash > 0 && this.real).setAlpha(0.5);
      place(c, x + (i === 0 ? -1 : 1), y, frame, flip, inv);
    });

    // Invulnerable (potion, Death Defiance): a pulsing gilt rim, one pixel around the silhouette. Unleashed: a steady
    // lavender rim (he is untouchable throughout) and the breathing violet halo outside it.
    const rim = visible && n.phase === 'play' && (voidOn || (n.invuln > 0 && Math.floor(this.t * 8) % 3 !== 0));
    this.aura.forEach((a, i) => {
      a.setVisible(rim && this.real).setTintFill(voidOn ? VOID_RIM : 0xf0d38a).setAlpha(voidOn ? Math.min(1, this.voidK * 1.5) : 1);
      place(a, x + [1, -1, 0, 0][i]!, y + [0, 0, 1, -1][i]!, frame, flip, inv);
    });
    const breath = 0.36 + 0.1 * Math.sin(this.t * 2.4);
    this.halo.forEach((h, i) => {
      h.setVisible(visible && voidOn && n.phase === 'play').setAlpha(Math.round(breath * this.voidK * 8) / 8);
      place(h, x + HALO_AT[i]![0], y + HALO_AT[i]![1], frame, flip, inv);
    });

    // Dash afterimages: the last positions, every GHOST_GAP render frames, fading out after the dash.
    if (n.clip === 'dash') {
      if (this.ghostLife <= 0) this.trail = [];
      this.ghostLife = 0.14;
      this.trail.unshift({ x, y, frame, flip, inv });
      this.trail.length = Math.min(this.trail.length, GHOSTS * GHOST_GAP + 1);
    } else this.ghostLife = Math.max(0, this.ghostLife - dt);
    this.ghosts.forEach((g, i) => {
      const h = this.trail[(i + 1) * GHOST_GAP];
      const on = !!h && this.ghostLife > 0 && this.real;
      g.setVisible(on);
      if (!on) return;
      place(g, h.x, h.y, h.frame, h.flip, h.inv);
      g.setAlpha(GHOST_ALPHA[i]! * Math.min(1, this.ghostLife / 0.14));
    });

    // The live scarf and the ember eye, from this frame's anchors (y mirrored under the God's Flip).
    const a = this.real ? nilAnchors(this.look)[n.clip]?.[index] : undefined;
    const whole = !!a && visible && a.form >= 1 && n.phase !== 'dead';
    const fx = flip ? -1 : 1;
    const fy = inv ? -1 : 1;
    this.scarf.clear();
    this.hairGfx.clear();
    if (a && whole) {
      const kx = x + fx * a.knot[0];
      const ky = y + fy * a.knot[1];
      const back = -fx;
      const jump = !this.knot || Math.abs(kx - this.knot.x) + Math.abs(ky - this.knot.y) > 40;
      if (jump) {
        for (const tl of this.tails) tl.reset(kx, ky, back, fy);
        this.stepped = { x: kx, y: ky };
        this.hair.clear();
      }
      const speed = this.knot ? Math.hypot(kx - this.knot.x, ky - this.knot.y) / Math.max(dt, 1e-3) / 100 : 0;
      this.knot = { x: kx, y: ky };
      if (hitstop <= 0) {
        // The knot glides across this frame's steps (a jump in one step would fling the chain).
        this.acc = Math.min(this.acc + dt, STEP * MAX_STEPS);
        const steps = Math.floor(this.acc / STEP);
        this.acc -= steps * STEP;
        const from = this.stepped ?? this.knot;
        for (let i = 1; i <= steps; i++) {
          const u = i / steps;
          for (const tl of this.tails) tl.step(from.x + (kx - from.x) * u, from.y + (ky - from.y) * u, back, fy, this.t, speed);
        }
        if (steps > 0) this.stepped = { x: kx, y: ky };
      }
      for (const tl of this.tails) tl.pin(kx, ky);
      this.drawScarf(fy, x + fx * a.head[0], y + fy * a.head[1]);
      // The hair: the locks painted in this frame hold the strands' roots; they carry on from the tips.
      const roots = a.hair.map(([b, t]) => [[x + fx * b[0], y + fy * b[1]], [x + fx * t[0], y + fy * t[1]]] as const);
      this.hair.update(roots, back, fy, this.t, dt, speed, hitstop > 0);
      this.drawHair(roots, fx, fy, x + fx * a.skull[0], y + fy * a.skull[1]);
    } else {
      this.knot = this.stepped = null;
      this.hair.clear();
    }

    this.facing = flip ? -1 : 1;
    this.eyeAt = a && whole ? { x: x + fx * a.eye[0], y: y + fy * a.eye[1] } : null;
    this.headAt = a && whole ? { x: x + fx * a.head[0], y: y + fy * a.head[1] } : null;
    const eyeOn = a && whole ? a.eyeOn : 0;
    const target = n.flash > 0 ? 0 : eyeOn >= 1.5 ? 0.75 : eyeOn >= 0.75 ? 0.38 + 0.1 * Math.sin(this.t * 2.6) : 0;
    this.glowA += (target - this.glowA) * Math.min(1, dt * (target > this.glowA ? 30 : 8));
    // (Unleashed, `voidRage.ts` burns his eyes violet in its place.)
    this.glow.setVisible(!!a && whole && this.glowA > 0.04 && !voidOn).setAlpha(Math.round(this.glowA * 8) / 8);
    if (a) this.glow.setPosition(x + fx * a.eye[0], y + fy * a.eye[1]);

    // Hazard respawn: the screen dips to ink and back in quarter steps (0.35 s).
    if (n.phase === 'respawn') {
      const k = 1 - Math.abs(n.phaseTick - half) / half;
      this.fade.setAlpha(Math.min(1, Math.round(k * 4) / 4));
    } else this.fade.setAlpha(0);
  }

  /** The Settings row changed: every sprite takes the other sheet, and the live ribbon starts over for its head. */
  private applyLook(look: NilLook): void {
    if (look === this.look) return;
    const key = nilSheetKey(look);
    if (!this.real || !this.sprite.scene.textures.exists(key)) return;
    this.look = look;
    for (const o of [this.sprite, ...this.ghosts, ...this.aura, ...this.halo, ...this.split]) o.setTexture(key, 'idle/0');
    this.hair = new NilHair(look);
    this.trail = [];
  }

  /** The hair's strands in whole pixels (`nilHair.ts`): ink around, behind the skull (hidden inside its circle at (hx, hy)). */
  private drawHair(roots: readonly (readonly [readonly [number, number], readonly [number, number]])[], fx: number, fy: number, hx: number, hy: number): void {
    const hidden = (px: number, py: number): boolean => (px + 0.5 - hx) ** 2 + (py + 0.5 - hy) ** 2 < SKULL_R2;
    const r = this.hair.raster(roots, fy, fx, hidden);
    const g = this.hairGfx;
    g.fillStyle(INK, 1);
    for (const [px, py] of r.ink) g.fillRect(px, py, 1, 1);
    for (const [k, tone] of r.hair) {
      g.fillStyle(HAIR_TONES[tone === HairTone.Light ? 2 : tone === HairTone.Body ? 1 : 0], 1);
      g.fillRect(hairKeyX(k), hairKeyY(k), 1, 1);
    }
  }

  /**
   * The tails in whole pixels: the long one lit with a shadow row near the knot, the short one in shadow; ink around.
   * Over the cloak but behind the head: nothing is drawn inside the head's circle at (hx, hy).
   */
  private drawScarf(down: number, hx: number, hy: number): void {
    const px = new Map<number, number>();
    const key = (x: number, y: number): number => (x + 8192) * 65536 + (y + 8192);
    const hidden = (x: number, y: number): boolean => (x + 0.5 - hx) ** 2 + (y + 0.5 - hy) ** 2 < HOOD_R2;
    const set = (x: number, y: number, c: number, over: boolean): void => {
      if (hidden(x, y)) return;
      const k = key(x, y);
      if (over || !px.has(k)) px.set(k, c);
    };
    // The short tail first, so the long one lies over it.
    for (const tl of [this.tails[1]!, this.tails[0]!]) {
      const pts = tl.points;
      const lit = tl.wide > 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        const wide = i <= tl.wide;
        linePx(Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y), (x, y) => {
          set(x, y, lit ? SCARF_MID : SCARF_DARK, true);
          if (wide) set(x, y + down, SCARF_DARK, false);
        });
      }
    }
    const g = this.scarf;
    g.fillStyle(INK, 1);
    for (const k of px.keys()) {
      const x = Math.floor(k / 65536) - 8192;
      const y = (k % 65536) - 8192;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!px.has(key(x + dx, y + dy)) && !hidden(x + dx, y + dy)) g.fillRect(x + dx, y + dy, 1, 1);
    }
    for (const [k, c] of px) {
      g.fillStyle(c, 1);
      g.fillRect(Math.floor(k / 65536) - 8192, (k % 65536) - 8192, 1, 1);
    }
  }
}
