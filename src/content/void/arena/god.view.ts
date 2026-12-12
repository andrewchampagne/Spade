/**
 * The God of Spades' fight, drawn from the sim's state each frame (VOID stream). Reads the God's brain state
 * (`god.ts` GodState) and his hazards' (`hazards.ts`): it never writes the sim.
 * - Hellfire: each beam's outline (the dotted edges and the channelling ring of the Chaos boon, `src/phaser/godBoons.ts`)
 *   then its geyser, drawn with the same bands, streaks, hot cap and embers (the user: "with the same visuals").
 * - The Deal's card floating face-up over his hand; the blade lanes and the spade at their edge; the Flip's warning
 *   (the card's edge glows); The Last Hand's five cards, the revealed one, the Ace's blade and its safe card; the
 *   burning slab; his aura; his shots (`shots.view.ts`) and their trails.
 * - The glow (the user, 2026-12-09: "larger attacks that are glowing with shaders"; `glow.view.ts`): the fire behind
 *   the actors (Hellfire, the pyre, the Ace's blade) and the God's afterimages glow in a layer under him; his shots and
 *   tells glow in one over everything but the particles; a rim of light hugs his silhouette, swelling through his
 *   windups. Without WebGL the layers just draw.
 * - Readable against the void (the user, 2026-12-09: "make sure that the final boss sprite and attacks are
 *   distinguishable from the background"): a dark umbra parts the sky behind him; his rim is pale bone (ember in a
 *   windup, gold while his weak point is open, white as he is struck), never the sky's violet; the glow layers cut a
 *   1-px ink ring round every shot, beam and tell; Hellfire's columns are edged in ink and burn light violet.
 * Whole pixels throughout; nothing is rotated or scaled (the glow is the VFX exception).
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import type { ActorRecord } from '../../../sim/level/actors.ts';
import { motes, sparks, confetti, type Fx } from '../../../phaser/vfx.ts';
import { VOID } from '../../palettes.ts';
import { GOD, platform, type DealtCard, type GodState } from '../god.ts';
import { HELLFIRE, PYRE, type PyreState, type VolleyState } from '../hazards.ts';
import { ARENA_X0, ARENA_X1, CEILING, full, SLAB_TOP, TABLE } from '../spec.ts';
import { glowLayer, type GlowLayer } from './glow.view.ts';
import { glowTexture, hex } from './paint.view.ts';
import { ShotView } from './shots.view.ts';

type G = Phaser.GameObjects.Graphics;
const TS = 16;
const R = VOID.ramps;
const V = R['void']!.map(hex);
const GD = R['goldEdge']!.map(hex);
const F = R['voidFire']!.map(hex);
const BONE = R['bone']!.map(hex);
const BLOOD = R['blood']!.map(hex);
const WHITE = 0xffffff;
const VOIDFIRE = [WHITE, F[2]!, F[1]!, V[4]!, V[3]!] as const;
const INK = V[0]!;
const EMBER = hex(R['dealer']![2]!);

const hash = (i: number, salt: number): number => (Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 40503)) >>> 0;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

// ---- tiny bitmaps: suit pips 7×7, rank digits 3×5 ----------------------------------------------------------------
const PIPS: Readonly<Record<string, readonly string[]>> = {
  S: ['...#...', '..###..', '.#####.', '#######', '##.#.##', '...#...', '..###..'],
  H: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'],
  D: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  C: ['..###..', '..###..', '##.#.##', '#######', '##.#.##', '...#...', '..###..'],
};
const FONT: Readonly<Record<string, readonly string[]>> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'], '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'], J: ['..#', '..#', '..#', '#.#', '###'], Q: ['###', '#.#', '#.#', '###', '..#'],
  K: ['#.#', '##.', '#..', '##.', '#.#'], A: ['.#.', '#.#', '###', '#.#', '#.#'],
};
const rankText = (r: number): string => (r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : r === 14 ? 'A' : String(r));

function bitmap(g: G, rows: readonly string[], x: number, y: number, color: number, alpha = 1, scale = 1): void {
  g.fillStyle(color, alpha);
  rows.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && g.fillRect(x + i * scale, y + j * scale, scale, scale)));
}

/** A bitmap turned half round (a card's lower index). */
const turned = (rows: readonly string[]): string[] => [...rows].reverse().map((r) => [...r].reverse().join(''));

/** A hollow rectangle `t` px thick from filled strips (whole pixels; a stroke would straddle them). */
function frame(g: G, x: number, y: number, w: number, h: number, t: number, color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.fillRect(x, y, w, t);
  g.fillRect(x, y + h - t, w, t);
  g.fillRect(x, y + t, t, h - 2 * t);
  g.fillRect(x + w - t, y + t, t, h - 2 * t);
}

/** A card face-up: gilt border, bone face, the rank in two corners, the pip in the middle. (x, y) top-left; 18×26 px. */
function cardFace(g: G, x: number, y: number, c: DealtCard, alpha = 1): void {
  const red = c.suit === 'H' || c.suit === 'D';
  g.fillStyle(V[0]!, alpha).fillRect(x - 1, y - 1, 20, 28);
  g.fillStyle(GD[1]!, alpha).fillRect(x, y, 18, 26);
  g.fillStyle(BONE[2]!, alpha).fillRect(x + 1, y + 1, 16, 24);
  const ink = red ? BLOOD[1]! : V[0]!;
  const t = rankText(c.rank);
  [...t].forEach((ch, i) => bitmap(g, FONT[ch]!, x + 2 + i * 4, y + 2, ink, alpha));
  [...t].reverse().forEach((ch, i) => bitmap(g, turned(FONT[ch]!), x + 13 - i * 4, y + 19, ink, alpha));
  bitmap(g, PIPS[c.suit]!, x + 6, y + 10, ink, alpha);
}

/** A card face-down: violet body, gilt border, a lattice and a gilt diamond. (x, y) top-left; w×h px. */
function cardBack(g: G, x: number, y: number, w: number, h: number, lit: number, alpha = 1): void {
  g.fillStyle(V[0]!, alpha).fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle(lit > 0 ? GD[2]! : GD[0]!, alpha).fillRect(x, y, w, h);
  g.fillStyle(V[2]!, alpha).fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle(V[3]!, alpha);
  for (let j = 3; j < h - 3; j += 4) for (let i = 3 + ((j >> 2) & 1) * 2; i < w - 3; i += 4) g.fillRect(x + i, y + j, 1, 1);
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(h / 2);
  g.fillStyle(lit > 0 ? WHITE : GD[1]!, alpha);
  for (let k = -3; k <= 3; k++) g.fillRect(cx - (3 - Math.abs(k)), cy + k, 2 * (3 - Math.abs(k)) + 1, 1);
}

// ---- shot trails ------------------------------------------------------------------------------------------------

/** Trails by sprite: how each shot leaves particles behind (called per shot per frame). */
const TRAILS: Readonly<Record<string, (fx: Fx, x: number, y: number) => void>> = {
  'god-orb': (fx, x, y) => Math.random() < 0.35 && motes(fx, x, y, 1, VOIDFIRE, 10, 2),
  'god-scythe': (fx, x, y) => Math.random() < 0.4 && fx.burst(x, y, { n: 1, ramp: VOIDFIRE, speed: [0, 8], life: [0.2, 0.4], shape: 'mote', glow: 1 }),
  'god-harpy': (fx, x, y) => Math.random() < 0.3 && fx.burst(x, y, { n: 1, ramp: [BLOOD[1]!, BLOOD[0]!], speed: [0, 10], life: [0.2, 0.5], g: 40 }),
  'god-blade': (fx, x, y) => fx.burst(x, y, { n: 1, ramp: VOIDFIRE, speed: [0, 20], life: [0.15, 0.35], jitter: 7, glow: 1, streak: 0.02 }),
  'god-knight': (fx, x, y) => Math.random() < 0.6 && fx.burst(x, y + 8, { n: 1, ramp: [F[2]!, F[1]!, V[4]!], speed: [5, 25], angle: -Math.PI / 2, spread: 1.6, life: [0.3, 0.6], jitter: 8, shape: 'mote', glow: 1 }),
  'god-knave': (fx, x, y) => Math.random() < 0.6 && fx.burst(x, y + 6, { n: 1, ramp: [F[2]!, F[1]!, V[4]!], speed: [5, 25], angle: -Math.PI / 2, spread: 1.6, life: [0.3, 0.6], jitter: 6, shape: 'mote', glow: 1 }),
  'god-wave': (fx, x, y) => Math.random() < 0.7 && fx.burst(x, y + 4, { n: 1, ramp: VOIDFIRE, speed: [20, 60], angle: -Math.PI / 2, spread: 1.0, life: [0.2, 0.45], g: 300, glow: 1 }),
};

// ---- the fight view ---------------------------------------------------------------------------------------------

/** The camera's view in world px. */
interface View {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

/** An afterimage of the God: his silhouette at a past pose, fading. */
interface Ghost {
  readonly img: Phaser.GameObjects.Sprite;
  life: number;
}

const GHOSTS = 8;
/** The God's sheet (`god.ts` view); his rim light and afterimages copy the actor view's sprite of it. */
const GOD_SHEET = 'void-god';

export class GodFightView {
  private readonly back: G;
  private readonly glow: G;
  private readonly front: G;
  /** Screen-space: the Flip's warning round the view's edge (the card's edge glows), and its additive halo. */
  private readonly hud: G;
  private readonly hudGlow: G;
  /** A gold aura while his weak point is open (additive), and the dark umbra that parts the sky behind him. */
  private readonly aura: Phaser.GameObjects.Image;
  private readonly umbra: Phaser.GameObjects.Image;
  /** The glow layers: under the actors (fire, afterimages), his rim light, over the actors (shots, tells). */
  private readonly under: GlowLayer;
  private readonly rim: GlowLayer;
  private readonly over: GlowLayer;
  private readonly shots: ShotView;
  private readonly halo: Phaser.GameObjects.Sprite | null;
  private readonly ghosts: Ghost[] = [];
  private godSprite: Phaser.GameObjects.Sprite | null = null;
  private last: { x: number; y: number; facing: number } | null = null;
  private ghostClock = 0;
  private readonly erupted = new Set<string>();
  private t = 0;
  private frame = 0;
  /** The Last Hand's slabs dressed as the arena's floating ones (`frame.view.ts`): underglows and a keystone each. */
  private readonly stones: Phaser.GameObjects.Image[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly sim: LevelSim, private readonly fx: () => Fx | null, private readonly reduced: () => boolean, fxOn: boolean) {
    this.under = glowLayer(scene, 58, fxOn, { radius: 10, strength: 1.25, ink: 0.75 });
    this.rim = glowLayer(scene, 95, fxOn, { radius: 7, strength: 1.8, haloOnly: true });
    this.over = glowLayer(scene, 96, fxOn, { radius: 9, strength: 1.5, ink: 0.85 });
    this.back = scene.add.graphics();
    this.under.layer.add(this.back.setDepth(1));
    this.glow = scene.add.graphics().setDepth(100).setBlendMode(Phaser.BlendModes.ADD);
    this.front = scene.add.graphics();
    this.over.layer.add(this.front.setDepth(1));
    this.hud = scene.add.graphics().setDepth(112).setScrollFactor(0);
    this.hudGlow = scene.add.graphics().setDepth(101).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD);
    this.aura = scene.add.image(0, 0, glowTexture(scene)).setDepth(59).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    // Over the sky's planes (≤ 24), under the backwall and the slab (30, 40): it darkens only the void behind him.
    this.umbra = scene.add.image(0, 0, glowTexture(scene)).setDepth(25).setTint(INK).setVisible(false);
    this.shots = new ShotView(scene, sim, this.over.layer);
    // His rim light and afterimages copy his sprite, so they need its sheet (and the rim, the glow pass).
    const sheet = scene.textures.exists(GOD_SHEET);
    this.halo = sheet && this.rim.pipe ? scene.add.sprite(0, 0, GOD_SHEET, 'idle/0').setVisible(false) : null;
    if (this.halo) this.rim.layer.add(this.halo);
    else this.rim.layer.setVisible(false);
    if (sheet)
      for (let i = 0; i < GHOSTS; i++) {
        const img = scene.add.sprite(0, 0, GOD_SHEET, 'idle/0').setVisible(false).setTintFill(F[1]!);
        this.under.layer.add(img.setDepth(0));
        this.ghosts.push({ img, life: 0 });
      }
  }

  private actors(id: string): ActorRecord[] {
    return this.sim.state.actors.filter((a) => a.defId === id && !a.dead);
  }

  /** The view in world px (the geysers draw only its rows; edge markers stay inside it). */
  private viewport(cam: Phaser.Cameras.Scene2D.Camera): View {
    return { top: cam.scrollY, bottom: cam.scrollY + 360, left: cam.scrollX, right: cam.scrollX + 640 };
  }

  update(_time: number, dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    this.t += dt;
    this.frame++;
    const T = this.reduced() ? this.t * 0.25 : this.t;
    for (const g of [this.back, this.glow, this.front, this.hud, this.hudGlow]) g.clear();
    const vp = this.viewport(cam);
    const god = this.sim.state.actors.find((a) => a.defId === 'god');
    for (const v of [...this.actors('god-hellfire'), ...this.actors('god-hellfire-down')]) this.volley(v, T, vp);
    for (const p of this.actors('god-pyre')) this.pyre(p.state as PyreState, T);
    if (god) this.god(god, T, vp);
    else {
      this.aura.setVisible(false);
      this.umbra.setVisible(false);
    }
    this.body(god, dt);
    // The scene's interpolation (the actor view's): whole through hit-stop.
    const alpha = this.sim.state.hitstop > 0 ? 1 : ((this.scene as unknown as { alpha?: number }).alpha ?? 1);
    this.shots.update(alpha);
    this.trails();
  }

  /** The actor view's sprite of him (found by his sheet; found again if it was rebuilt). */
  private sprite(): Phaser.GameObjects.Sprite | null {
    const s = this.godSprite;
    if (s && s.active && s.scene) return s;
    const found = this.scene.children.list.find((o): o is Phaser.GameObjects.Sprite => o instanceof Phaser.GameObjects.Sprite && o.texture.key === GOD_SHEET);
    this.godSprite = found ?? null;
    return this.godSprite;
  }

  /**
   * His body's light: the rim hugging his silhouette (violet; gold while the weak point is open; white as he is struck;
   * swelling through a windup), afterimages while he moves fast, embers lifting off his flames, a gust as he turns.
   */
  private body(a: ActorRecord | undefined, dt: number): void {
    const src = this.sprite();
    const alive = !!a && !a.dead && a.dying === 0 && !!src && src.visible;
    const calm = this.reduced();
    for (const g of this.ghosts) {
      if (g.life <= 0) continue;
      g.life -= dt * 2.4;
      // Under the ink ring's threshold (0.3), so the afterimages stay soft.
      g.img.setVisible(g.life > 0).setAlpha(Math.max(0, g.life) * 0.28);
    }
    if (!alive || !a || !src) {
      this.halo?.setVisible(false);
      this.last = null;
      return;
    }
    const s = a.state as GodState;
    if (this.halo && this.rim.pipe) {
      const windup = a.stage === 'windup' ? clamp01(s.tick / 60) : 0;
      const color = a.flash > 0 ? WHITE : s.open ? GD[1]! : windup > 0.5 ? EMBER : BONE[1]!;
      this.halo.setVisible(true).setTexture(src.texture.key, src.frame.name).setOrigin(src.originX, src.originY).setPosition(src.x, src.y).setFlip(src.flipX, src.flipY).setTintFill(color);
      this.rim.pipe.strength = a.flash > 0 ? 2.8 : s.open ? 2.2 : 1.4 + windup * 1.0 + Math.sin(this.t * 2.2) * 0.1;
      this.rim.pipe.radius = s.open || windup > 0.5 ? 9 : 7;
    }
    const fx = this.fx();
    const moved = this.last ? Math.hypot(src.x - this.last.x, src.y - this.last.y) : 0;
    this.ghostClock -= dt;
    if (!calm && (moved > 1.6 || a.stage === 'roar') && this.ghostClock <= 0) {
      this.ghostClock = 0.05;
      const g = this.ghosts.find((k) => k.life <= 0) ?? this.ghosts.reduce((m, k) => (k.life < m.life ? k : m), this.ghosts[0]!);
      if (g) {
        g.life = 1;
        g.img.setVisible(true).setTexture(src.texture.key, src.frame.name).setOrigin(src.originX, src.originY).setPosition(src.x, src.y).setFlip(src.flipX, src.flipY).setTintFill(s.open ? GD[1]! : F[1]!).setAlpha(0.28);
      }
    }
    if (fx) {
      // Embers lifting off his flames.
      if (Math.random() < dt * (calm ? 5 : 12)) fx.burst(src.x + (Math.random() - 0.5) * 47, src.y - 11 - Math.random() * 25, { n: 1, ramp: VOIDFIRE, speed: [8, 26], angle: -Math.PI / 2, spread: 0.7, life: [0.5, 1.1], g: -30, shape: 'mote', glow: 1, flicker: 6 });
      // A gust of void-fire as he turns.
      if (this.last && this.last.facing !== a.facing) motes(fx, src.x, src.y - 96, 8, VOIDFIRE, 40, 30);
    }
    this.last = { x: src.x, y: src.y, facing: a.facing };
  }

  // ---- Hellfire
  private volley(a: ActorRecord, T: number, vp: View): void {
    const s = a.state as VolleyState;
    s.beams.forEach((b, i) => {
      const age = s.t - b.t0;
      const cx = Math.round(b.x * TS);
      const top = b.top * TS;
      const base = b.base * TS;
      if (age < HELLFIRE.tele) this.outline(cx, top, base, s.down, age / HELLFIRE.tele, T, vp);
      else {
        const key = `${a.uid}:${i}`;
        if (!this.erupted.has(key)) {
          this.erupted.add(key);
          const fx = this.fx();
          const y = s.down ? top : base;
          if (fx) {
            sparks(fx, cx, y, s.down ? Math.PI / 2 : -Math.PI / 2, 14, 1.2, VOIDFIRE);
            motes(fx, cx, y, 10, VOIDFIRE, 50, 14);
            fx.ring(cx, y, 4, 34, F[2]!, 0.3, 2);
            fx.light(cx, y, 64, F[1]!, 0.5);
          }
        }
        this.geyser(cx, top, base, s.down, (age - HELLFIRE.tele) / 120, T, vp);
        // Light the darkness along the column while it burns (the sim's one light sits at its middle).
        const burn = age - HELLFIRE.tele;
        const fx = this.fx();
        if (fx && burn < HELLFIRE.rise + HELLFIRE.hold && this.frame % 6 === 0) {
          const len = (base - top) * Math.min(1, (burn + 1) / HELLFIRE.rise);
          const lo = Math.max(s.down ? top : base - len, vp.top - 40);
          const hi = Math.min(s.down ? top + len : base, vp.bottom + 40);
          for (let y = lo + 24; y < hi; y += 80) fx.light(cx, y, 64, F[1]!, 0.12);
        }
      }
    });
  }

  /** The outline: a pool of void light and the channelling ring at its base, dotted edges up the column. */
  private outline(cx: number, top: number, base: number, down: boolean, p: number, T: number, vp: View): void {
    const g = this.front;
    const by = Math.round(down ? top + 1 : base - 1);
    const hw = Math.round(HELLFIRE.halfWidth * TS);
    this.back.fillStyle(F[1]!, 0.05 + 0.14 * p);
    for (let dy = -4; dy <= 4; dy++) {
      const h = Math.round((hw + 6) * Math.sqrt(1 - (dy / 4.5) ** 2));
      this.back.fillRect(cx - h, by + dy, 2 * h + 1, 1);
    }
    const N = 24;
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
      const lit = i / N < p;
      g.fillStyle(lit ? WHITE : F[1]!, lit ? 1 : 0.8);
      g.fillRect(cx + Math.round((hw + 6) * Math.cos(a)), by + Math.round(4.5 * Math.sin(a)), 2, 1);
    }
    const spin = T * 1.6;
    g.fillStyle(F[1]!, 0.9);
    for (let i = 0; i < 4; i++) {
      const a = spin + (i / 4) * Math.PI * 2;
      g.fillRect(cx + Math.round(hw * 0.6 * Math.cos(a)), by + Math.round(3 * Math.sin(a)), 2, 1);
    }
    // The dotted edges of the coming geyser, brightening as it fills; the last fifth flickers at the core.
    g.fillStyle(p > 0.5 ? WHITE : F[2]!, 0.35 + 0.6 * p);
    const y0 = Math.max(top, vp.top - 8);
    const y1 = Math.min(base, vp.bottom + 8);
    const phase = Math.floor(T * 24) % 8;
    for (let y = y0 - (y0 % 8) + (down ? phase : 8 - phase); y < y1; y += 8) {
      g.fillRect(cx - hw, y, 1, 4);
      g.fillRect(cx + hw - 1, y, 1, 4);
    }
    if (p > 0.8 && Math.floor(T * 30) % 2 === 0) {
      g.fillStyle(F[2]!, 0.6);
      for (let y = y0; y < y1; y += 6) g.fillRect(cx - 1, y, 2, 3);
    }
  }

  /** The geyser, as the Chaos boon draws it: bands, streaks racing away from the base, a hot cap, embers. */
  private geyser(cx: number, top: number, base: number, down: boolean, age: number, T: number, vp: View): void {
    const X = { rise: HELLFIRE.rise / 120, hold: HELLFIRE.hold / 120, fade: HELLFIRE.fade / 120 };
    const hw = Math.round(HELLFIRE.halfWidth * TS);
    const u = Math.min(1, age / X.rise);
    const fadeK = clamp01((age - X.rise - X.hold) / X.fade);
    const A = fadeK > 0 ? Math.ceil((1 - fadeK) * 4) / 4 : 1;
    if (A <= 0) return;
    const sc = 1 - 0.5 * fadeK;
    const len = (base - top) * u;
    const frontY = Math.round(down ? top + len : base - len);
    const lo = down ? top : frontY;
    const hi = down ? frontY : base;
    const y0 = Math.max(lo, vp.top - 8);
    const y1 = Math.min(hi, vp.bottom + 8);
    if (y1 <= y0) return;
    const b = this.back;
    const gl = this.glow;
    for (let y = y0 - (((y0 % 4) + 4) % 4); y < y1; y += 4) {
      const tongue = Math.sin(y * 0.09 + T * 14) * 3 + Math.sin(y * 0.23 - T * 23) * 2;
      const half = Math.max(4, Math.round(hw * sc + tongue));
      const mid = Math.max(2, Math.round(half * 0.68 + Math.sin(y * 0.17 - T * 19) * 2));
      const core = Math.max(1, Math.round(half * 0.34 + Math.sin(y * 0.31 + T * 27)));
      // Edged in ink, then light violet to a white seam: a column of light cut out of the violet sky.
      b.fillStyle(INK, 0.8 * A).fillRect(cx - half - 3, y, 2 * (half + 3), 4);
      b.fillStyle(F[1]!, A).fillRect(cx - half, y, 2 * half, 4);
      b.fillStyle(F[2]!, A).fillRect(cx - mid, y, 2 * mid, 4);
      b.fillStyle(WHITE, 0.55 * A).fillRect(cx - core, y, 2 * core, 4);
      if (((y >> 2) + Math.floor(T * 20)) % 3 !== 0) b.fillStyle(WHITE, A).fillRect(cx - 1, y, 2, 4);
      gl.fillStyle(V[5]!, 0.17 * A).fillRect(cx - half - 9, y, 2 * (half + 9), 4);
    }
    // Streaks racing away from the base.
    for (let i = 0; i < 10; i++) {
      const speed = 220 + (i % 4) * 40;
      const period = 120 + (i % 3) * 50;
      const x = cx + Math.round(((((i * 5) % 9) - 4) / 4) * hw * sc * 0.72);
      const ph = (T * speed + i * 47) % period;
      b.fillStyle(i % 2 ? F[2]! : WHITE, 0.95 * A);
      if (down) for (let yy = y0 - period + ph; yy < y1 + 12; yy += period) yy >= lo && yy <= hi && b.fillRect(x, Math.round(yy), 2, 8 + (i % 3) * 3);
      else for (let yy = y1 + period - ph; yy > y0 - 12; yy -= period) yy >= lo && yy <= hi && b.fillRect(x, Math.round(yy), 2, 8 + (i % 3) * 3);
    }
    // The hot cap on the front while it rises.
    if (u < 1) {
      const capY = down ? frontY - 3 : frontY;
      b.fillStyle(WHITE, 1).fillRect(cx - Math.round(hw * 0.6), capY, Math.round(hw * 1.2), 3);
      b.fillStyle(F[2]!, 1).fillRect(cx - hw, down ? capY - 3 : capY + 3, 2 * hw, 3);
      gl.fillStyle(F[1]!, 0.3).fillRect(cx - hw - 14, capY - 8, 2 * hw + 28, 16);
    }
    // Embers drifting off both edges.
    const span = vp.bottom - vp.top + 48;
    for (let i = 0; i < 22; i++) {
      const h1 = hash(i, cx);
      const side = h1 & 1 ? 1 : -1;
      const dx = hw * sc + 4 + ((h1 >>> 3) % 22);
      const yy = vp.bottom + 24 - ((T * (60 + ((h1 >>> 8) % 80)) + ((h1 >>> 12) % span)) % span);
      if (yy < lo || yy > hi) continue;
      b.fillStyle(i % 3 === 0 ? WHITE : F[2]!, 0.9 * A).fillRect(cx + side * Math.round(dx), Math.round(yy), 2, 2);
    }
  }

  // ---- The God
  private god(a: ActorRecord, T: number, vp: View): void {
    const s = a.state as GodState;
    const x = Math.round(a.x * TS);
    const feet = Math.round(a.y * TS);
    const stage = a.stage;
    // The umbra: the void darkens behind him, so his silhouette and its pale rim stand off the fire; the gold aura only
    // while his weak point is open. Sized to the 176×200 sheet (the old one × 1.375).
    this.umbra
      .setVisible(a.dying === 0)
      .setPosition(x, feet - 85)
      .setDisplaySize(340, 370)
      .setAlpha(0.62 + Math.sin(T * 1.7) * 0.04);
    this.aura
      .setVisible(a.dying === 0 && s.open)
      .setPosition(x, feet - 80)
      .setDisplaySize(316, 316)
      .setTint(GD[1]!)
      .setAlpha(0.5 + Math.sin(T * 1.7) * 0.05);

    // The Deal: the card floating face-up over his raised hand, bobbing; it flashes as it resolves.
    if (s.drawn && (stage === 'windup' || stage === 'active')) {
      // The sim's `hand` (2.9, 7.1 tiles): the card's centre.
      const hx = x + a.facing * 46 - 9;
      const hy = feet - 127 + Math.round(Math.sin(T * 5) * 1.5);
      const k = stage === 'windup' ? clamp01(s.tick / GOD.dealTell) : 1;
      this.glow.fillStyle(GD[1]!, 0.12 + 0.18 * k).fillRect(hx - 6, hy - 6, 30, 38);
      cardFace(this.front, hx, hy, s.drawn, stage === 'active' ? 0.6 : 1);
      if (stage === 'active' || k > 0.85) frame(this.front, hx - 3, hy - 3, 24, 32, 1, WHITE, 0.9);
    }

    // The Flip's warning: the card's edge (the view's) glows gold, faster as it nears; chevrons along both sides point
    // the way gravity is about to turn.
    if (s.warn > 0) {
      const p = 1 - s.warn / GOD.flipWarn;
      const beat = 0.6 + 0.4 * Math.sin(T * (8 + p * 22));
      frame(this.hud, 0, 0, 640, 360, 2, GD[2]!, (0.6 + 0.4 * p) * beat);
      frame(this.hud, 2, 2, 636, 356, 1, GD[0]!, 0.7 * beat);
      for (let k = 0; k < 5; k++) frame(this.hudGlow, 3 + k * 3, 3 + k * 3, 634 - k * 6, 354 - k * 6, 3, GD[1]!, (0.35 + 0.35 * p) * beat * (1 - k / 5));
      // Chevrons 7 px wide, 2 px thick, marching the way gravity will turn.
      const up = !s.inverted;
      const run = Math.floor(T * 48) % 28;
      for (const ex of [14, 626]) {
        for (let y = -28 + (up ? 28 - run : run); y < 388; y += 28) {
          for (let i = 0; i < 4; i++) {
            const yy = up ? y + i : y - i;
            this.hud.fillStyle(i === 0 ? GD[2]! : GD[1]!, (0.55 + 0.45 * p) * beat).fillRect(ex - i - 1, yy, 2, 2).fillRect(ex + i - 1, yy, 2, 2);
          }
        }
        this.hudGlow.fillStyle(GD[1]!, 0.18 * beat).fillRect(ex - 8, 0, 16, 360);
      }
    }

    // A blade's tell: a dotted lane across the arena, the spade at its edge.
    if (s.blade) {
      const p = clamp01(s.blade.t / GOD.bladeTell);
      const y = Math.round(s.blade.y * TS);
      const ex = s.blade.dir === 1 ? Math.max(ARENA_X0 * TS, vp.left) + 10 : Math.min(ARENA_X1 * TS, vp.right) - 10;
      this.front.fillStyle(F[2]!, 0.2 + 0.6 * p);
      const off = Math.floor(T * 40) % 10;
      for (let xx = ARENA_X0 * TS + off; xx < ARENA_X1 * TS; xx += 10) this.front.fillRect(xx, y, 5, 1);
      bitmap(this.front, PIPS['S']!, ex - 7, y - 7, p > 0.7 && Math.floor(T * 20) % 2 ? WHITE : F[2]!, 1, 2);
      this.glow.fillStyle(F[1]!, 0.25 * p).fillRect(ARENA_X0 * TS, y - 6, (ARENA_X1 - ARENA_X0) * TS, 12);
    }

    // The Last Hand.
    this.keystones(s.dealt);
    if (s.dealt) this.lastHand(a, s, T, vp);
  }

  /** The dealt slabs get the floating slabs' dressing while they stand (made once, when first dealt). */
  private keystones(show: boolean): void {
    if (show && this.stones.length === 0 && this.scene.textures.exists('void-keystone')) {
      const glowKey = glowTexture(this.scene);
      for (let k = 0; k < TABLE.cards.spans.length; k++) {
        const c = platform(k);
        for (let x = c.x0; x < c.x1; x += 2)
          this.stones.push(this.scene.add.image((x + 1) * TS, c.y * TS + 10, glowKey).setDisplaySize(52, 18).setTint(V[4]!).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(39));
        this.stones.push(this.scene.add.image(Math.round(((c.x0 + c.x1) / 2) * TS - 4.5), c.y * TS + 8, 'void-keystone').setOrigin(0).setDepth(40));
      }
    }
    for (const o of this.stones) o.setVisible(show);
  }

  private lastHand(a: ActorRecord, s: GodState, T: number, vp: View): void {
    const stage = a.stage;
    for (let k = 0; k < TABLE.cards.spans.length; k++) {
      const c = platform(k);
      const cx = Math.round(((c.x0 + c.x1) / 2) * TS);
      const top = c.y * TS;
      const bob = Math.round(Math.sin(T * 1.4 + k * 1.3) * 2);
      const safe = s.safe === k;
      if (s.reveal === k) {
        // The revealed card: a great frame behind him, glowing while he reaches through.
        // The revealed card: a great card stood on its platform, a window he reaches through; gold-lit while open.
        const x0 = cx - 34;
        const y0 = top - 118;
        this.back.fillStyle(s.open ? V[3]! : V[1]!, 0.88).fillRect(x0 + 2, y0 + 2, 64, 108);
        frame(this.back, x0, y0, 68, 112, 2, s.open ? GD[2]! : GD[1]!);
        frame(this.back, x0 + 5, y0 + 5, 58, 102, 1, s.open ? GD[1]! : GD[0]!, 0.8);
        bitmap(this.back, PIPS['S']!, x0 + 8, y0 + 8, s.open ? GD[2]! : GD[1]!);
        bitmap(this.back, turned(PIPS['S']!), x0 + 53, y0 + 97, s.open ? GD[2]! : GD[1]!);
        this.glow.fillStyle(s.open ? GD[1]! : V[4]!, s.open ? 0.2 + 0.08 * Math.sin(T * 10) : 0.08).fillRect(x0 - 4, y0 - 4, 76, 120);
      } else cardBack(this.front, cx - 8, top - 64 + bob, 16, 22, safe ? 1 : 0, 0.92);
      if (safe) {
        // The Ace's one safe place: a glowing card back and a column of light onto its platform.
        const pulse = 0.5 + 0.5 * Math.sin(T * 9);
        this.glow.fillStyle(GD[1]!, 0.16 + 0.12 * pulse).fillRect(c.x0 * TS, top - 70, (c.x1 - c.x0) * TS, 70);
        frame(this.front, c.x0 * TS, top - 2, (c.x1 - c.x0) * TS, 4, 1, GD[2]!, 0.6 + 0.4 * pulse);
        this.edgeArrow(cx, top - 24, GD[2]!, T, vp);
      }
      if (s.reveal === k && s.open) this.edgeArrow(cx, top - 60, GD[1]!, T, vp);
    }
    // The Ace of Spades: its card rising at the starting edge through the tell, then the blade sweeping.
    if (s.safe >= 0 && !s.ace && stage === 'windup') {
      const dir = platform(s.safe).x0 < (ARENA_X0 + ARENA_X1) / 2 ? -1 : 1;
      // At the edge it sweeps from, kept inside the view.
      const ex = dir === 1 ? Math.max((ARENA_X0 + 2) * TS, vp.left + 30) : Math.min((ARENA_X1 - 2) * TS, vp.right - 30);
      const p = clamp01(s.tick / GOD.aceTell);
      const cy = Math.round(SLAB_TOP * TS - 30 - p * 60);
      this.glow.fillStyle(F[1]!, 0.2 + 0.3 * p).fillRect(ex - 22, CEILING * TS, 44, (SLAB_TOP - CEILING) * TS);
      this.front.fillStyle(V[0]!).fillRect(ex - 16, cy - 23, 32, 46);
      this.front.fillStyle(GD[1]!).fillRect(ex - 15, cy - 22, 30, 44);
      this.front.fillStyle(BONE[2]!).fillRect(ex - 14, cy - 21, 28, 42);
      bitmap(this.front, PIPS['S']!, ex - 7, cy - 7, V[0]!, 1, 2);
      bitmap(this.front, FONT['A']!, ex - 12, cy - 19, V[0]!);
      this.front.fillStyle(F[2]!, 0.3 + 0.5 * p);
      for (let y = CEILING * TS; y < SLAB_TOP * TS; y += 8) this.front.fillRect(ex, y, 1, 4);
    }
    if (s.ace) {
      const x = Math.round(s.ace.x * TS);
      const y0 = CEILING * TS;
      const y1 = SLAB_TOP * TS;
      for (let k = 3; k >= 1; k--) this.back.fillStyle(F[1]!, 0.5 / k).fillRect(x - s.ace.dir * k * 12 - 10, y0, 20, y1 - y0);
      this.back.fillStyle(V[0]!).fillRect(x - 10, y0, 20, y1 - y0);
      this.back.fillStyle(F[2]!).fillRect(x + (s.ace.dir === 1 ? 8 : -10), y0, 2, y1 - y0);
      this.front.fillStyle(WHITE).fillRect(x + (s.ace.dir === 1 ? 10 : -12), y0, 2, y1 - y0);
      this.glow.fillStyle(V[5]!, 0.35).fillRect(x - 30, y0, 60, y1 - y0);
      for (let y = y0 + 20; y < y1; y += 48) bitmap(this.back, PIPS['S']!, x - 7, y, F[2]!, 0.9, 2);
    }
  }

  /** A pulsing arrow at the view's edge pointing at (x, y) when it is off-screen (the arena is wider than the view). */
  private edgeArrow(x: number, y: number, color: number, T: number, vp: View): void {
    const side = x < vp.left + 8 ? -1 : x > vp.right - 8 ? 1 : 0;
    if (side === 0) return;
    const ax = Math.round(side === -1 ? vp.left + 6 : vp.right - 7);
    const ay = Math.round(Math.max(vp.top + 44, Math.min(vp.bottom - 44, y)));
    const nudge = Math.round(Math.sin(T * 8) * 2) * side;
    const g = this.front;
    g.fillStyle(V[0]!, 0.9);
    for (let i = 0; i <= 7; i++) g.fillRect(ax + nudge - side * i - (side === 1 ? 1 : 0), ay - i - 1, 2, 2 * i + 3);
    g.fillStyle(color, 0.8 + 0.2 * Math.sin(T * 10));
    for (let i = 0; i <= 6; i++) g.fillRect(ax + nudge - side * i, ay - i, 1, 2 * i + 1);
    cardBack(g, ax + nudge - side * 18 - 5, ay - 7, 10, 14, 1);
    this.glow.fillStyle(color, 0.25).fillRect(ax - 14, ay - 14, 28, 28);
  }

  // ---- The burning slab
  private pyre(s: PyreState, T: number): void {
    const x0 = ARENA_X0 * TS;
    const x1 = full(TABLE.chute.x0) * TS;
    const y = SLAB_TOP * TS;
    if (s.t < PYRE.kindle) {
      // Kindling: the slab's edge glows, faster as it catches; embers lift.
      const p = s.t / PYRE.kindle;
      if (Math.sin(T * (6 + p * 20)) > 0) {
        this.front.fillStyle(F[1]!, 0.3 + 0.6 * p);
        for (let x = x0; x < x1; x += 6) this.front.fillRect(x + (Math.floor(T * 12) % 6), y, 3, 1);
      }
      const fx = this.fx();
      if (fx && Math.random() < 0.3 + p) motes(fx, x0 + Math.random() * (x1 - x0), y - 2, 1, VOIDFIRE, 30, 2);
      return;
    }
    // Burning: tongues of void-fire along the whole slab, a hot base line, a glow over it.
    for (let x = x0; x < x1; x += 2) {
      const n = Math.sin(x * 0.21 + T * 9) + Math.sin(x * 0.07 - T * 5.3) + Math.sin(x * 0.53 + T * 15);
      const h = Math.max(2, Math.round(6 + n * 2.6));
      this.back.fillStyle(V[4]!, 0.9).fillRect(x, y - h, 2, h);
      this.back.fillStyle(F[1]!).fillRect(x, y - Math.round(h * 0.7), 2, Math.round(h * 0.7));
      this.back.fillStyle(F[2]!).fillRect(x, y - Math.round(h * 0.35), 2, Math.round(h * 0.35));
    }
    this.front.fillStyle(WHITE, 0.8).fillRect(x0, y - 1, x1 - x0, 1);
    this.glow.fillStyle(F[1]!, 0.22).fillRect(x0, y - 18, x1 - x0, 18);
    const fx = this.fx();
    if (fx && Math.random() < 0.8) fx.burst(x0 + Math.random() * (x1 - x0), y - 4, { n: 1, ramp: VOIDFIRE, speed: [10, 40], angle: -Math.PI / 2, spread: 0.8, life: [0.4, 0.9], g: -60, shape: 'mote', glow: 1, flicker: 8 });
  }

  // ---- Shot trails
  private trails(): void {
    const fx = this.fx();
    if (!fx) return;
    for (const p of this.sim.state.projectiles) {
      const fn = TRAILS[p.spec.sprite];
      if (fn) fn(fx, p.x * TS, p.y * TS);
    }
  }

  /** One-shot beats from the sim (`void.god.*`). */
  beat(kind: string, x: number, y: number): void {
    const fx = this.fx();
    if (!fx) return;
    if (kind === 'ward') {
      fx.ring(x, y, 3, 16, GD[1]!, 0.18, 1);
      fx.star(x, y, 4, GD[2]!, 0.12);
    } else if (kind === 'blink') {
      // The blink (the stalk): a sliver of void-fire folding shut where he was and open where he lands.
      fx.ring(x, y - 80, 4, 40, F[2]!, 0.25, 2);
      motes(fx, x, y - 80, 12, VOIDFIRE, 50, 60);
      sparks(fx, x, y - 80, -Math.PI / 2, 8, 0.8, VOIDFIRE);
      fx.light(x, y - 80, 90, F[1]!, 0.45);
    } else if (kind === 'flip') {
      fx.ring(x, y - 60, 10, 260, GD[1]!, 0.6, 2);
      confetti(fx, x, y - 60, 24, 1.4);
    } else if (kind === 'deal') {
      for (let k = 0; k < TABLE.cards.spans.length; k++) {
        const c = platform(k);
        confetti(fx, ((c.x0 + c.x1) / 2) * TS, c.y * TS - 20, 6, 0.8);
      }
    } else if (kind === 'fall') {
      confetti(fx, x, y - 60, 70, 2.2);
      sparks(fx, x, y - 60, -Math.PI / 2, 30, 2, [WHITE, GD[2]!, GD[1]!, GD[0]!]);
      fx.ring(x, y - 60, 10, 320, WHITE, 0.9, 3);
      fx.light(x, y - 60, 220, GD[1]!, 1.2);
    }
  }

  destroy(): void {
    this.shots.destroy();
    for (const g of [this.back, this.glow, this.front, this.hud, this.hudGlow]) g.destroy();
    for (const g of this.ghosts) g.img.destroy();
    for (const o of this.stones) o.destroy();
    this.halo?.destroy();
    this.aura.destroy();
    this.umbra.destroy();
    for (const l of [this.under, this.rim, this.over]) l.layer.destroy();
  }
}
