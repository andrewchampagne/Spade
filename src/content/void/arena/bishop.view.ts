/**
 * The Void Bishop's trial, drawn (VOID stream; chamber 1, `../bishop.ts`). From his state each frame: the ward (a ring
 * of gilt runes turning about him while the choir sings; it rings white when struck and shatters when the trial is
 * won) and the Pillars of Judgment (a faint gold haze and a ground rune that brighten through the 0.8 s mark, then a
 * white-gold beam falling to the ground, narrowing as it fades). One-shots from his brain: the chant's and the trial's
 * rings, sparks where a beam lands, the ward's ring, the shatter of the ward. Gold, white and bone only: never the sky's
 * violets (the readability rule, `progress/P3-VOID.md`).
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { chips, motes, sparks, type Fx } from '../../../phaser/vfx.ts';
import { VOID } from '../../palettes.ts';
import { BISHOP, type BishopState } from '../bishop.ts';
import { clamp01, liveBoss, type FightView } from './fight.view.ts';
import { glowLayer, type GlowLayer } from './glow.view.ts';
import { hex } from './paint.view.ts';

type G = Phaser.GameObjects.Graphics;
const TS = 16;
const R = VOID.ramps;
const GD = R['goldEdge']!.map(hex);
const BONE = R['bone']!.map(hex);
const F = R['voidFire']!.map(hex);
const WHITE = 0xffffff;
const GLINT = 0xfff4c8;
const GOLDS = [WHITE, GLINT, GD[2]!, GD[1]!] as const;

/** The ward: runes, radius (px) about the body's centre (the mask is 50 px over the anchor), turn rate (rad/s). */
const WARD = { runes: 10, r: 34, spin: 0.6, centre: 46 } as const;

interface Ring {
  x: number;
  y: number;
  age: number;
  life: number;
  r0: number;
  r1: number;
  color: number;
}

export class BishopFightView implements FightView {
  private readonly under: GlowLayer;
  private readonly over: GlowLayer;
  private readonly haze: G;
  private readonly beams: G;
  private readonly ward: G;
  private readonly rings: Ring[] = [];
  private wardFlash = 0;
  private wardGone = 0;
  private t = 0;
  private moteClock = 0;

  constructor(scene: Phaser.Scene, private readonly sim: LevelSim, private readonly fx: () => Fx | null, private readonly reduced: () => boolean, fxOn: boolean) {
    this.under = glowLayer(scene, 58, fxOn, { radius: 9, strength: 1.2, ink: 0.6 });
    this.over = glowLayer(scene, 96, fxOn, { radius: 9, strength: 1.5, ink: 0.85 });
    this.haze = scene.add.graphics();
    this.under.layer.add(this.haze.setDepth(1));
    this.beams = scene.add.graphics();
    this.over.layer.add(this.beams.setDepth(1));
    this.ward = scene.add.graphics().setDepth(97).setBlendMode(Phaser.BlendModes.ADD);
  }

  update(t: number, dt: number): void {
    this.t = t;
    this.haze.clear();
    this.beams.clear();
    this.ward.clear();
    this.wardFlash = Math.max(0, this.wardFlash - dt * 5);
    const b = liveBoss<BishopState>(this.sim, 'v-bishop');
    if (b) {
      this.drawWard(b.x * TS, b.y * TS - WARD.centre, b.state, dt);
      this.drawPillars(b.state, dt);
    }
    this.drawRings(dt);
  }

  /** The ward's runes turn about him while the trial is undecided; once won they are gone (the shatter is an event). */
  private drawWard(x: number, y: number, s: BishopState, dt: number): void {
    if (s.stage === 'won') {
      this.wardGone = Math.min(1, this.wardGone + dt * 3);
      return;
    }
    const g = this.ward;
    const flash = this.wardFlash;
    const calm = this.reduced();
    const turn = calm ? 0 : this.t * WARD.spin;
    const r = WARD.r + Math.round(Math.sin(this.t * 2.1) * 1.5) + Math.round(flash * 4);
    g.lineStyle(1, flash > 0.2 ? WHITE : GD[1]!, 0.22 + 0.4 * flash);
    g.strokeEllipse(Math.round(x), Math.round(y), r * 2, Math.round(r * 2 * 0.9));
    for (let i = 0; i < WARD.runes; i++) {
      const a = turn + (i / WARD.runes) * Math.PI * 2;
      const rx = Math.round(x + Math.cos(a) * r);
      const ry = Math.round(y + Math.sin(a) * r * 0.9);
      const lit = 0.55 + 0.45 * Math.sin(this.t * 3 + i * 1.7);
      g.fillStyle(flash > 0.2 ? WHITE : GD[1]!, (0.45 + 0.35 * lit) * (0.8 + flash));
      g.fillRect(rx - 1, ry - 2, 3, 5);
      g.fillRect(rx - 2, ry - 1, 5, 3);
      g.fillStyle(WHITE, 0.5 * lit + flash * 0.5);
      g.fillRect(rx, ry, 1, 1);
    }
  }

  /** The marks (haze and ground runes, brightening), the beams (white-gold, then narrowing). */
  private drawPillars(s: BishopState, dt: number): void {
    if (s.pillars === 'none' || s.cols.length === 0) return;
    const P = BISHOP.pillars;
    const half = P.half * TS;
    for (const c of s.cols) {
      const x = Math.round(c.x * TS);
      const top = Math.round(c.top * TS);
      const bot = Math.round(c.bottom * TS);
      if (s.pillars === 'mark') {
        const p = clamp01(s.pt / P.windup);
        const late = p > 0.85 && Math.floor(this.t * 20) % 2 === 0;
        this.haze.fillStyle(GD[1]!, 0.05 + 0.14 * p);
        this.haze.fillRect(x - half, top, half * 2, bot - top);
        // A thread of light that thickens late: a warning, never mistaken for the beam (24 px, white-cored).
        this.beams.fillStyle(late ? WHITE : GD[2]!, 0.12 + 0.7 * p * p);
        this.beams.fillRect(x - (p > 0.6 ? 1 : 0), top, p > 0.6 ? 2 : 1, bot - top);
        // The ground rune: an ellipse that tightens toward the strike, its gold dashes turning.
        const rr = Math.round(half * (1.6 - 0.6 * p));
        this.beams.lineStyle(1, late ? WHITE : GD[1]!, 0.5 + 0.5 * p);
        this.beams.strokeEllipse(x, bot - 2, rr * 2, 6);
        this.beams.fillStyle(GLINT, 0.6 + 0.4 * p);
        for (let i = 0; i < 6; i++) {
          const a = this.t * 2.4 + (i / 6) * Math.PI * 2;
          this.beams.fillRect(Math.round(x + Math.cos(a) * rr) - 1, Math.round(bot - 2 + Math.sin(a) * 3), 2, 1);
        }
        this.moteClock += dt;
      } else {
        const fading = s.pillars === 'fade';
        const k = fading ? 1 - clamp01(s.pt / P.fade) : 1;
        const w = Math.max(1, Math.round(half * (fading ? k : 1)));
        const flick = this.reduced() ? 0 : Math.round(Math.sin(this.t * 40 + c.x) * 1);
        this.haze.fillStyle(GD[1]!, 0.25 * k);
        this.haze.fillRect(x - w - 3, top, (w + 3) * 2, bot - top);
        this.beams.fillStyle(GD[2]!, 0.9 * k);
        this.beams.fillRect(x - w - flick, top, (w + flick) * 2, bot - top);
        this.beams.fillStyle(WHITE, k);
        this.beams.fillRect(x - Math.ceil(w * 0.45), top, Math.ceil(w * 0.45) * 2, bot - top);
        // The splash where it lands.
        this.beams.fillStyle(GLINT, 0.8 * k);
        this.beams.fillEllipse(x, bot - 1, w * 4, 5);
      }
    }
    const fx = this.fx();
    if (fx && s.pillars === 'mark' && this.moteClock > 0.12 && !this.reduced()) {
      this.moteClock = 0;
      for (const c of s.cols) motes(fx, c.x * TS, c.bottom * TS - 2, 1, GOLDS, 46, 6);
    }
  }

  private drawRings(dt: number): void {
    const g = this.beams;
    for (const r of this.rings) {
      r.age += dt;
      const p = clamp01(r.age / r.life);
      const rad = Math.round(r.r0 + (r.r1 - r.r0) * (1 - (1 - p) * (1 - p)));
      g.lineStyle(p < 0.5 ? 2 : 1, r.color, (1 - p) * 0.9);
      g.strokeEllipse(Math.round(r.x), Math.round(r.y), rad * 2, Math.round(rad * 2 * 0.85));
    }
    for (let i = this.rings.length - 1; i >= 0; i--) if (this.rings[i]!.age >= this.rings[i]!.life) this.rings.splice(i, 1);
  }

  private ring(x: number, y: number, life: number, r0: number, r1: number, color: number): void {
    if (this.rings.length < 24) this.rings.push({ x, y, age: 0, life, r0, r1, color });
  }

  event(id: string, x: number, y: number, dir: number): void {
    const fx = this.fx();
    if (id === 'chant') this.ring(x, y, 0.9, 10, dir >= 2 ? 70 : 48, GD[1]!);
    else if (id === 'begin') {
      this.ring(x, y, 1.4, 12, 140, WHITE);
      this.ring(x, y, 1.1, 8, 90, GD[2]!);
    } else if (id === 'wave') this.ring(x, y, 1.1, 10, 110, GD[2]!);
    else if (id === 'ward') {
      this.wardFlash = 1;
      if (fx) sparks(fx, x - dir * WARD.r * 0.8, y, dir > 0 ? Math.PI : 0, 6, 0.7, GOLDS);
    } else if (id === 'pillar') {
      if (fx) {
        sparks(fx, x, y - 2, -Math.PI / 2, 10, 1, GOLDS);
        motes(fx, x, y - 4, 4, GOLDS, 70, 10);
      }
    } else if (id === 'won') {
      this.ring(x, y, 1.6, 20, 160, WHITE);
      if (fx) chips(fx, x, y, 22, [GD[2]!, GD[1]!, BONE[2]!, F[2]!], 1.6, -Math.PI / 2, Math.PI * 2, false);
    }
  }

  beat(): void {
    /* the room's light handles the chamber beats */
  }

  destroy(): void {
    this.haze.destroy();
    this.beams.destroy();
    this.ward.destroy();
    this.under.layer.destroy();
    this.over.layer.destroy();
  }
}
