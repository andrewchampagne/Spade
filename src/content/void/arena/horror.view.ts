/**
 * The Void Horror's fight, drawn (VOID stream; chamber 3, `../horror.ts`). From his state each frame: his eye's glow
 * (it swells through the Gaze), the slam's spot (a ring that tightens under falling ink), the shockwaves (ink crests
 * running the floor), the Ink Sweep's reach along the floor, and the Gaze's beam from the eye to wherever it stops.
 * One-shots from his brain: the slam's splash, the waves' ebb, the sweep's smear, the pillars' dust as they rise, the
 * clank of his armoured front, the eye struck, the roar. He and his sky are blackish violet (the user, 2026-12-12:
 * "mostly blackish purple, with simple colors"), so every tell is white-violet and white on an ink bed, his eye's
 * violet only as an accent (the readability rule, `progress/P3-VOID.md`). He reads off that sky as the God does: a
 * dark umbra parts it behind him and a violet halo hugs his silhouette (white as he is struck, white-violet through
 * the Gaze).
 */
import Phaser from 'phaser';
import type { ActorRecord } from '../../../sim/level/actors.ts';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { chips, motes, puff, sparks, type Fx } from '../../../phaser/vfx.ts';
import { VOID } from '../../palettes.ts';
import { FLOOR_Y } from '../chambers.ts';
import { eyeOf, HORROR, type HorrorState } from '../horror.ts';
import { clamp01, liveBoss, pixLine, type FightView } from './fight.view.ts';
import { glowLayer, type GlowLayer } from './glow.view.ts';
import { glowTexture, hex } from './paint.view.ts';

type G = Phaser.GameObjects.Graphics;
const TS = 16;
const R = VOID.ramps;
const V = R['void']!.map(hex);
const F = R['voidFire']!.map(hex);
const INK = V[0]!;
const WHITE = 0xffffff;
/** The tells' lit edge (white-violet), their mid tone, and his eye's violet (light and dark). */
const LIT = F[2]!;
const MID = V[5]!;
const EYE = F[1]!;
const EYE_DK = F[0]!;
const SPRAY = [WHITE, LIT, EYE, EYE_DK] as const;
const INKS = [MID, INK, INK, EYE_DK] as const;
const SMOKE = [LIT, MID, V[4]!] as const;

/** His sheet (`../horror.ts` view): the halo copies the actor view's sprite of it. */
const SHEET = 'void-horror';

/** The slam's spot to its impact (ticks): the lock to the strike. */
const SPOT = HORROR.slam.windup - HORROR.slam.lock + HORROR.slam.impact;

interface Smear {
  x: number;
  y: number;
  dir: number;
  age: number;
  life: number;
}

export class HorrorFightView implements FightView {
  private readonly under: GlowLayer;
  private readonly over: GlowLayer;
  private readonly glow: G;
  private readonly marks: G;
  private readonly smears: Smear[] = [];
  /** His edge light (a halo-only glow layer round a copy of his sprite) and the umbra behind him. */
  private readonly rim: GlowLayer;
  private readonly halo: Phaser.GameObjects.Sprite | null;
  private readonly umbra: Phaser.GameObjects.Image;
  private src: Phaser.GameObjects.Sprite | null = null;
  private flare = 0;
  private t = 0;
  private drip = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly sim: LevelSim, private readonly fx: () => Fx | null, private readonly reduced: () => boolean, fxOn: boolean) {
    this.under = glowLayer(scene, 58, fxOn, { radius: 9, strength: 1.2, ink: 0.55 });
    this.over = glowLayer(scene, 96, fxOn, { radius: 8, strength: 1.4, ink: 0.85 });
    this.glow = scene.add.graphics();
    this.under.layer.add(this.glow.setDepth(1));
    this.marks = scene.add.graphics();
    this.over.layer.add(this.marks.setDepth(1));
    this.rim = glowLayer(scene, 95, fxOn, { radius: 4, strength: 1.6, haloOnly: true });
    this.halo = scene.textures.exists(SHEET) && this.rim.pipe ? scene.add.sprite(0, 0, SHEET, 'idle/0').setVisible(false) : null;
    if (this.halo) this.rim.layer.add(this.halo);
    else this.rim.layer.setVisible(false);
    // Over the sky's planes (≤ 24), under the backwall and the slab (30, 40): it darkens only the void behind him.
    this.umbra = scene.add.image(0, 0, glowTexture(scene)).setDepth(25).setTint(INK).setVisible(false);
  }

  update(t: number, dt: number): void {
    this.t = t;
    this.glow.clear();
    this.marks.clear();
    this.flare = Math.max(0, this.flare - dt * 2);
    const b = liveBoss<HorrorState>(this.sim, 'v-horror');
    this.body(b);
    if (b) {
      const s = b.state;
      this.drawEye(b, s);
      if (s.marked) this.drawSpot(s, dt);
      if (s.attack.startsWith('sweep')) this.drawReach(b, s);
      this.drawWaves(s);
      if (s.beam) this.drawBeam(s);
    }
    this.drawSmears(dt);
  }

  /** The actor view's sprite of him (found by his sheet; found again if it was rebuilt). */
  private sprite(): Phaser.GameObjects.Sprite | null {
    const s = this.src;
    if (s && s.active && s.scene) return s;
    const found = this.scene.children.list.find((o): o is Phaser.GameObjects.Sprite => o instanceof Phaser.GameObjects.Sprite && o.texture.key === SHEET && o !== this.halo);
    this.src = found ?? null;
    return this.src;
  }

  /** His body's light: the umbra behind him and the halo round his silhouette (gone once he starts to die). */
  private body(b: ActorRecord<HorrorState> | null): void {
    const src = this.sprite();
    if (!b || b.dying > 0 || !src || !src.visible) {
      this.halo?.setVisible(false);
      this.umbra.setVisible(false);
      return;
    }
    const s = b.state;
    const gazing = s.attack.startsWith('gaze') && (s.stage === 'windup' || s.stage === 'active');
    if (this.halo && this.rim.pipe) {
      const color = b.flash > 0 ? WHITE : gazing ? LIT : EYE;
      this.halo.setVisible(true).setTexture(src.texture.key, src.frame.name).setOrigin(src.originX, src.originY).setPosition(src.x, src.y).setFlip(src.flipX, src.flipY).setTintFill(color);
      this.rim.pipe.strength = b.flash > 0 ? 2.8 : gazing ? 2.2 : 1.6 + (this.reduced() ? 0 : Math.sin(this.t * 1.8) * 0.1);
    }
    this.umbra.setVisible(true).setPosition(Math.round(src.x), Math.round(src.y) - 56).setDisplaySize(210, 230).setAlpha(0.6);
  }

  /** His eye: a violet glow over the face, swelling through the Gaze's windup and burning while it looks. */
  private drawEye(b: { x: number; y: number; facing: 1 | -1 }, s: HorrorState): void {
    const e = eyeOf(b as never);
    const x = Math.round(e.x * TS);
    const y = Math.round(e.y * TS);
    const gazing = s.attack.startsWith('gaze');
    const charge = gazing && s.stage === 'windup' ? clamp01(s.t / HORROR.gaze.windup) : gazing && s.stage === 'active' ? 1 : 0;
    const pulse = this.reduced() ? 0 : Math.sin(this.t * 3) * 0.1;
    const r = Math.round(7 + 9 * charge + 6 * this.flare);
    this.glow.fillStyle(EYE, 0.18 + 0.25 * charge + pulse * 0.5).fillCircle(x, y, r);
    this.glow.fillStyle(WHITE, 0.15 + 0.5 * charge).fillCircle(x, y, Math.round(r * 0.35));
  }

  /** The slam's spot: a ring on the floor tightening to the strike, ink falling onto it from the claws above. */
  private drawSpot(s: HorrorState, dt: number): void {
    const p = clamp01(s.st / SPOT);
    const late = p > 0.75 && Math.floor(this.t * 20) % 2 === 0;
    const x = Math.round(s.spot * TS);
    const y = Math.round(FLOOR_Y * TS);
    const half = Math.round(HORROR.slam.half * TS);
    const r = Math.round(half * (1.6 - 0.6 * p));
    const g = this.marks;
    g.fillStyle(INK, 0.35 + 0.3 * p).fillEllipse(x, y - 1, r * 2 + 4, 7);
    g.lineStyle(3, INK, 0.6).strokeEllipse(x, y - 1, r * 2, 6);
    g.lineStyle(1, late ? WHITE : LIT, 0.55 + 0.45 * p).strokeEllipse(x, y - 1, r * 2, 6);
    // Its height: the column the arm will fill (3 tiles), its edges ticking up as the strike nears.
    const tall = Math.round(HORROR.slam.high * TS * p);
    g.fillStyle(INK, 0.5).fillRect(x - half - 1, y - tall - 1, 3, tall).fillRect(x + half - 2, y - tall - 1, 3, tall);
    g.fillStyle(late ? WHITE : LIT, 0.5 + 0.4 * p).fillRect(x - half, y - tall, 1, tall).fillRect(x + half - 1, y - tall, 1, tall);
    // Falling ink drops.
    this.drip += dt;
    for (let i = 0; i < 3; i++) {
      const k = ((this.t * 1.6 + i / 3) % 1 + 1) % 1;
      const dy = Math.round(-64 + 64 * k * k);
      const dx = Math.round((i - 1) * half * 0.5);
      g.fillStyle(INK, 0.9).fillRect(x + dx - 2, y + dy - 3, 4, 5);
      g.fillStyle(MID, 0.8).fillRect(x + dx - 1, y + dy - 2, 1, 2);
    }
  }

  /** The Ink Sweep's reach: a lit line along the floor (and a dashed edge at its far end), behind him for the second. */
  private drawReach(b: { x: number; y: number; facing: 1 | -1 }, s: HorrorState): void {
    const W = HORROR.sweep;
    const back = s.attack === 'sweep2' && s.stage === 'active' && s.t < HORROR.sweep2.back[0];
    if (s.stage !== 'windup' && !back) return;
    const p = back ? clamp01(s.t / HORROR.sweep2.back[0]) : clamp01(s.t / W.windup);
    const dir = back ? -b.facing : b.facing;
    const late = p > 0.8 && Math.floor(this.t * 20) % 2 === 0;
    const a = Math.round((b.x + dir * W.from) * TS);
    const z = Math.round((b.x + dir * W.to) * TS);
    const y = Math.round(b.y * TS) - 2;
    const top = Math.round((b.y - W.high) * TS);
    const g = this.marks;
    pixLine(g, a, y, z, y, late ? WHITE : LIT, 0.45 + 0.45 * p, INK, 2);
    for (let yy = y - 4; yy > top; yy -= 6) pixLine(g, z, yy, z, Math.max(top, yy - 3), LIT, 0.35 + 0.4 * p, INK);
  }

  /** The shockwaves: ink crests with a white-violet lip and violet spray, steep at their fronts. */
  private drawWaves(s: HorrorState): void {
    const g = this.marks;
    const y = Math.round(FLOOR_Y * TS);
    const W = Math.round(HORROR.wave.half * TS);
    for (const w of s.waves) {
      const x = Math.round(w.x * TS);
      for (let i = -W; i <= W; i++) {
        const u = (i * w.dir + W) / (2 * W);
        const h = Math.max(2, Math.round(u < 0.8 ? 4 + 12 * u : 16 - (u - 0.8) * 60));
        g.fillStyle(INK, 0.95).fillRect(x + i, y - h - 1, 1, h + 1);
        g.fillStyle(u > 0.55 ? WHITE : LIT, 0.9).fillRect(x + i, y - h - 1, 1, 1);
      }
      if (!this.reduced() && Math.floor(this.t * 30 + w.x) % 3 === 0) g.fillStyle(EYE, 0.9).fillRect(x + w.dir * W - 1, y - 18, 2, 2);
    }
  }

  /** The Gaze's beam: an ink bed, a violet body, a white core, from the eye to where it stops; a splash there. */
  private drawBeam(s: HorrorState): void {
    const b = s.beam!;
    const g = this.marks;
    const x0 = b.x0 * TS;
    const y0 = b.y0 * TS;
    const x1 = b.x1 * TS;
    const y1 = b.y1 * TS;
    const flick = this.reduced() ? 0 : Math.floor(this.t * 40) % 2;
    pixLine(g, x0, y0, x1, y1, EYE, 0.95, INK, 5 + flick);
    pixLine(g, x0, y0, x1, y1, WHITE, 1, EYE, 2);
    g.fillStyle(INK, 0.6).fillEllipse(Math.round(x1), Math.round(y1), 22, 9);
    g.fillStyle(WHITE, 0.9).fillEllipse(Math.round(x1), Math.round(y1), 14, 5);
  }

  private drawSmears(dt: number): void {
    const g = this.marks;
    for (const m of this.smears) {
      m.age += dt;
      const k = 1 - clamp01(m.age / m.life);
      const W = HORROR.sweep;
      const a = m.x + m.dir * W.from * TS;
      const z = m.x + m.dir * W.to * TS;
      for (let j = 0; j < 3; j++) {
        const yy = m.y - 6 - j * 14;
        pixLine(g, a, yy + 4, z, yy, j === 1 ? WHITE : LIT, 0.9 * k, INK, j === 1 ? 2 : 1);
      }
    }
    for (let i = this.smears.length - 1; i >= 0; i--) if (this.smears[i]!.age >= this.smears[i]!.life) this.smears.splice(i, 1);
  }

  event(id: string, x: number, y: number, dir: number): void {
    const fx = this.fx();
    if (id === 'sweep') {
      if (this.smears.length < 6) this.smears.push({ x, y, dir: dir < 0 ? -1 : 1, age: 0, life: 0.22 });
      return;
    }
    if (id === 'roar' || id === 'eye') this.flare = 1;
    if (!fx) return;
    if (id === 'slam') {
      chips(fx, x, y - 2, 14, INKS, 1.3, -Math.PI / 2, Math.PI * 1.1, true);
      sparks(fx, x, y - 2, -Math.PI / 2, 8, 0.9, SPRAY);
      puff(fx, x, y - 4, 0, -10, 8, 16, 0.6, SMOKE);
    } else if (id === 'ebb') motes(fx, x, y - 2, 3, SPRAY, 16, 6);
    else if (id === 'rise') puff(fx, x, y - 2, 0, -6, 6, 11, 0.5, SMOKE);
    else if (id === 'spot') motes(fx, x, y - 2, 4, SMOKE, 14, 10);
    else if (id === 'turn') puff(fx, x, y - 2, dir * 10, -4, 6, 12, 0.5, SMOKE);
    else if (id === 'burn') sparks(fx, x, y, -Math.PI / 2, 2, 0.6, SPRAY);
    else if (id === 'block') sparks(fx, x, y, dir > 0 ? Math.PI : 0, 6, 0.7, [WHITE, LIT, MID]);
    else if (id === 'eyehit') sparks(fx, x, y, -Math.PI / 2, 10, 1, SPRAY);
    else if (id === 'eye') motes(fx, x, y, 8, SPRAY, 10, 16);
    else if (id === 'roar') {
      chips(fx, x, y, 18, INKS, 1.6, -Math.PI / 2, Math.PI * 2, true);
      motes(fx, x, y, 12, SPRAY, 40, 20);
    }
  }

  beat(): void {
    /* the room's light handles the chamber beats */
  }

  destroy(): void {
    this.glow.destroy();
    this.marks.destroy();
    this.halo?.destroy();
    this.umbra.destroy();
    this.under.layer.destroy();
    this.over.layer.destroy();
    this.rim.layer.destroy();
  }
}
