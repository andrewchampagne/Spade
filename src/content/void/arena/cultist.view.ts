/**
 * The Void Cultist's duel, drawn (VOID stream; chamber 2, `../cultist.ts`). From her state each frame: the candles on
 * the perches (they gutter as she passes through smoke and burn crimson in phase 2), the Dash Slash's streak line, the
 * Candle Blink's mark (a ring of smoke and a porcelain mask that tracks Nil, then locks and tightens), the Dagger Fan's
 * five aim lines, and her thrown daggers (`shots.view.ts`). One-shots from her brain: the cuts' arcs, the dash's dust
 * and afterimages, the smoke she melts into and re-forms from, the throw's flash, the roar's burst of masks. Her room's
 * sky is crimson and violet, so every tell is bone and white on an ink bed (crimson only as an accent): the readability
 * rule (`progress/P3-VOID.md`).
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { chips, motes, puff, sparks, type Fx } from '../../../phaser/vfx.ts';
import { VOID } from '../../palettes.ts';
import { CANDLES } from '../chambers.ts';
import { CULTIST, type CultistState } from '../cultist.ts';
import { clamp01, liveBoss, type FightView } from './fight.view.ts';
import { glowLayer, type GlowLayer } from './glow.view.ts';
import { hex } from './paint.view.ts';
import { ShotView } from './shots.view.ts';

type G = Phaser.GameObjects.Graphics;
const TS = 16;
const R = VOID.ramps;
const BONE = R['bone']!.map(hex);
const BLOOD = R['blood']!.map(hex);
const GD = R['goldEdge']!.map(hex);
const INK = R['void']!.map(hex)[0]!;
const WHITE = 0xffffff;
const GLINT = 0xfff4c8;
const CRIMSON = [WHITE, BONE[2]!, BLOOD[1]!, BLOOD[0]!] as const;
const SMOKE = [BONE[2]!, BONE[1]!, BONE[0]!] as const;
const MASKS = [WHITE, BONE[2]!, BONE[2]!, BLOOD[1]!] as const;

/** Each tell's run to its strike (ticks): the line and the aim from their locks; the locked mark to its cut. */
const LINE = CULTIST.dash.windup - CULTIST.dash.lock;
const AIM = CULTIST.fan.windup - CULTIST.fan.lock;
const MARK = CULTIST.blink.windup - CULTIST.blink.lock + CULTIST.blink.slash;
/** Her chest and her mask over the feet (px; the 49 px body). */
const CHEST = 20;
const FACE = 42;

/** The mask the mark wears: '#' porcelain, 'o' an eye slit. */
const MASK = ['.###.', '#####', '#o#o#', '#####', '.###.', '..#..'] as const;

interface Arc {
  x: number;
  y: number;
  dir: 1 | -1;
  kind: number;
  age: number;
  life: number;
}

interface Ghost {
  x: number;
  y: number;
  dir: number;
  age: number;
  life: number;
}

/** A cut's sweep in facing-right space (radians, 0 = forward, up negative) and its reach (px). */
function sweep(kind: number): { a0: number; a1: number; rx: number; ry: number; up: number } {
  if (kind === 2) return { a0: 1.1, a1: -0.3, rx: 24, ry: 14, up: 12 };
  if (kind === 3) return { a0: -0.8, a1: 0.8, rx: 26, ry: 12, up: CHEST };
  if (kind === 4) return { a0: 1.3, a1: -1.9, rx: 26, ry: 30, up: 26 };
  if (kind === 9) return { a0: -0.6, a1: 0.7, rx: 40, ry: 14, up: CHEST };
  return { a0: -2.0, a1: 0.6, rx: 24, ry: 24, up: 24 };
}

/** A crisp 1-px line from (x0, y0) to (x1, y1) (px) in `c`, on a 3-px ink bed so it reads on any sky. */
function pixLine(g: G, x0: number, y0: number, x1: number, y1: number, c: number, a: number): void {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const at = (i: number): [number, number] => [Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)];
  g.fillStyle(INK, 0.65 * a);
  for (let i = 0; i <= n; i += 2) {
    const [x, y] = at(i);
    g.fillRect(x - 1, y - 1, 3, 3);
  }
  g.fillStyle(c, a);
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i);
    g.fillRect(x, y, 1, 1);
  }
}

export class CultistFightView implements FightView {
  private readonly under: GlowLayer;
  private readonly over: GlowLayer;
  private readonly glow: G;
  private readonly marks: G;
  private readonly candles: G;
  private readonly shots: ShotView;
  private readonly arcs: Arc[] = [];
  private readonly ghosts: Ghost[] = [];
  private gutter = 0;
  private t = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly sim: LevelSim, private readonly fx: () => Fx | null, private readonly reduced: () => boolean, fxOn: boolean) {
    this.under = glowLayer(scene, 58, fxOn, { radius: 8, strength: 1.1, ink: 0.5 });
    this.over = glowLayer(scene, 96, fxOn, { radius: 7, strength: 1.4, ink: 0.85 });
    this.glow = scene.add.graphics();
    this.under.layer.add(this.glow.setDepth(1));
    this.marks = scene.add.graphics();
    this.over.layer.add(this.marks.setDepth(1));
    // The candles stand on the perches, in front of the room and behind the fighters.
    this.candles = scene.add.graphics().setDepth(59);
    this.shots = new ShotView(scene, sim, this.over.layer);
  }

  update(t: number, dt: number): void {
    this.t = t;
    this.glow.clear();
    this.marks.clear();
    this.candles.clear();
    this.gutter = Math.max(0, this.gutter - dt * 2.5);
    const b = liveBoss<CultistState>(this.sim, 'v-cultist');
    this.drawCandles(b?.state.phase === 2);
    if (b) {
      const s = b.state;
      if (s.tell === 'line') this.drawLine(s);
      else if (s.tell === 'mark') this.drawMark(s);
      else if (s.tell === 'aim') this.drawAim(s);
    }
    this.drawArcs(dt);
    this.drawGhosts(dt);
    const alpha = this.sim.state.hitstop > 0 ? 1 : ((this.scene as unknown as { alpha?: number }).alpha ?? 1);
    this.shots.update(alpha);
  }

  /** A wax candle on each perch's middle: its flame flickers (low while she moves through smoke), its light pools. */
  private drawCandles(red: boolean): void {
    const calm = this.reduced();
    CANDLES.forEach((c, i) => {
      const x = Math.round(c.x * TS);
      const y = Math.round(c.y * TS);
      const g = this.candles;
      g.fillStyle(INK, 1).fillRect(x - 3, y - 10, 6, 10);
      g.fillStyle(BONE[2]!, 1).fillRect(x - 2, y - 9, 4, 9);
      g.fillStyle(BONE[1]!, 1).fillRect(x + 1, y - 8, 1, 8);
      g.fillRect(x - 2, y - 9, 1, 3);
      g.fillStyle(INK, 1).fillRect(x, y - 11, 1, 2);
      const lick = calm ? 0 : Math.floor(this.t * 11 + i * 2.3) % 3;
      const tall = Math.max(1, Math.round((4 + (lick === 1 ? 1 : 0)) * (1 - this.gutter * 0.7)));
      const body = red ? BLOOD[1]! : GD[1]!;
      g.fillStyle(body, 1).fillRect(x - 1, y - 11 - tall, 3, tall);
      g.fillStyle(red ? BONE[2]! : GLINT, 1).fillRect(x, y - 10 - tall + (lick === 2 ? 1 : 0), 1, Math.max(1, tall - 1));
      const r = Math.round((14 + lick) * (1 - this.gutter * 0.5));
      this.glow.fillStyle(body, 0.16).fillCircle(x, y - 13, r);
      this.glow.fillStyle(red ? BONE[2]! : GLINT, 0.22).fillCircle(x, y - 13, Math.round(r * 0.45));
    });
  }

  /** The Dash Slash's streak: a bone thread on ink runs out to where she will stop, bright dashes racing along it. */
  private drawLine(s: CultistState): void {
    const p = clamp01(s.tt / LINE);
    const late = p > 0.75 && Math.floor(this.t * 20) % 2 === 0;
    const x0 = Math.round(s.ox * TS);
    const x1 = Math.round(s.tx * TS);
    const y = Math.round(s.oy * TS) - CHEST;
    const dir = x1 >= x0 ? 1 : -1;
    const len = Math.round(Math.abs(x1 - x0) * clamp01(p / 0.4));
    const left = dir > 0 ? x0 : x0 - len;
    const h = p > 0.5 ? 2 : 1;
    const g = this.marks;
    g.fillStyle(INK, 0.7).fillRect(left, y - 1, len, h + 2);
    g.fillStyle(BONE[2]!, 0.45 + 0.35 * p).fillRect(left, y, len, h);
    const scroll = this.reduced() ? 0 : Math.floor(this.t * 90) % 8;
    g.fillStyle(late ? WHITE : GLINT, 0.95);
    for (let d = scroll; d < len - 3; d += 8) g.fillRect(dir > 0 ? x0 + d : x0 - d - 3, y, 3, h);
    // The floor beneath, where her feet will skid.
    g.fillStyle(BONE[1]!, 0.25 + 0.3 * p).fillRect(left, Math.round(s.oy * TS) - 1, len, 1);
    if (len >= Math.abs(x1 - x0) - 1) {
      // Where she stops: a cut mark.
      g.fillStyle(INK, 0.8);
      for (let k = -4; k <= 4; k++) g.fillRect(x1 + k - 1, y + k - 1, 3, 3).fillRect(x1 + k - 1, y - k - 1, 3, 3);
      g.fillStyle(late ? WHITE : BONE[2]!, 0.8 + 0.2 * p);
      for (let k = -4; k <= 4; k++) g.fillRect(x1 + k, y + k, 1, 1).fillRect(x1 + k, y - k, 1, 1);
    }
  }

  /** The blink's mark: a smoke ring on the ground and a porcelain mask; faint while it tracks, tightening once locked. */
  private drawMark(s: CultistState): void {
    const x = Math.round(s.tx * TS);
    const y = Math.round(s.ty * TS);
    const g = this.marks;
    const p = s.locked ? clamp01(s.tt / MARK) : 0;
    const late = s.locked && p > 0.8 && Math.floor(this.t * 20) % 2 === 0;
    const r = s.locked ? Math.round(15 - 6 * p) : 15;
    const a = s.locked ? 0.55 + 0.45 * p : 0.32;
    if (s.locked) {
      g.lineStyle(3, INK, 0.5 * a).strokeEllipse(x, y - 1, r * 2, 6);
      g.lineStyle(1, late ? WHITE : BONE[2]!, a).strokeEllipse(x, y - 1, r * 2, 6);
    }
    const turn = this.reduced() ? 0 : this.t * (s.locked ? 3 : 1.5);
    g.fillStyle(BONE[2]!, a);
    for (let i = 0; i < 8; i++) {
      const ang = turn + (i / 8) * Math.PI * 2;
      g.fillRect(Math.round(x + Math.cos(ang) * r) - 1, Math.round(y - 1 + Math.sin(ang) * 3), 2, 1);
    }
    // The thread of smoke she will rise along, and the mask she will wear.
    g.fillStyle(INK, 0.3 + 0.3 * p).fillRect(x - 1, y - FACE + 6, 3, FACE - 7);
    g.fillStyle(BONE[1]!, 0.2 + 0.4 * p).fillRect(x, y - FACE + 6, 1, FACE - 7);
    const mx = x - 2;
    const my = y - FACE;
    g.fillStyle(INK, Math.min(1, a + 0.2)).fillRect(mx - 1, my - 1, 7, 8);
    MASK.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === '.') return;
        g.fillStyle(ch === 'o' ? (late ? WHITE : BLOOD[1]!) : BONE[2]!, ch === 'o' ? Math.min(1, a + 0.2) : a);
        g.fillRect(mx + i, my + j, 1, 1);
      }),
    );
  }

  /** The Dagger Fan's aim: five lines from her hand, lengthening and brightening to the throw. */
  private drawAim(s: CultistState): void {
    const F = CULTIST.fan;
    const p = clamp01(s.tt / AIM);
    const late = p > 0.75 && Math.floor(this.t * 20) % 2 === 0;
    const ox = s.ox * TS;
    const oy = s.oy * TS;
    const aim = Math.atan2(s.ty * TS - oy, s.tx * TS - ox);
    const len = 40 + 64 * p;
    for (let i = 0; i < F.n; i++) {
      const ang = aim + (i / (F.n - 1) - 0.5) * F.spread;
      const mid = i === (F.n - 1) / 2;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      pixLine(this.marks, ox + c * 8, oy + sn * 8, ox + c * len, oy + sn * len, late && mid ? WHITE : BONE[2]!, (0.4 + 0.5 * p) * (mid ? 1 : 0.75));
    }
  }

  /** The cuts: a crescent that sweeps out fast and fades (bone, white inside, a crimson rim). */
  private drawArcs(dt: number): void {
    const g = this.marks;
    for (const c of this.arcs) {
      c.age += dt;
      const p = clamp01(c.age / c.life);
      const w = sweep(c.kind);
      const drawn = clamp01(p / 0.3);
      const fade = 1 - clamp01((p - 0.3) / 0.7);
      const cx = c.x + c.dir * 4;
      const cy = c.y - w.up;
      const ink: number[] = [];
      const body: number[] = [];
      // One segment every px of arc, so the cut draws as a single stroke.
      const n = Math.ceil(Math.abs(w.a1 - w.a0) * Math.max(w.rx, w.ry));
      for (let k = 0; k <= n * drawn; k++) {
        const u = k / n;
        const ang = w.a0 + (w.a1 - w.a0) * u;
        const thick = Math.max(1, Math.round(3 * Math.sin(Math.PI * u) * (1 - p * 0.5)));
        const px = Math.round(cx + Math.cos(ang) * w.rx * c.dir);
        const py = Math.round(cy + Math.sin(ang) * w.ry);
        ink.push(px - 1, py - 1, thick + 2);
        body.push(px, py, thick, u < 0.25 ? BLOOD[1]! : u < 0.85 ? WHITE : BONE[2]!);
      }
      g.fillStyle(INK, 0.7 * fade);
      for (let k = 0; k < ink.length; k += 3) g.fillRect(ink[k]!, ink[k + 1]!, ink[k + 2]!, ink[k + 2]!);
      for (let k = 0; k < body.length; k += 4) g.fillStyle(body[k + 3]!, fade).fillRect(body[k]!, body[k + 1]!, body[k + 2]!, body[k + 2]!);
    }
    for (let i = this.arcs.length - 1; i >= 0; i--) if (this.arcs[i]!.age >= this.arcs[i]!.life) this.arcs.splice(i, 1);
  }

  /** The dash's afterimages: crimson streaks where her body was. */
  private drawGhosts(dt: number): void {
    const g = this.marks;
    for (const h of this.ghosts) {
      h.age += dt;
      const k = 1 - clamp01(h.age / h.life);
      for (let j = 0; j < 4; j++) {
        const gx = Math.round(h.x - h.dir * (4 + j * 3));
        const gy = Math.round(h.y - 8 - j * 9);
        const w = Math.round(10 * k) + 2;
        g.fillStyle(INK, 0.45 * k).fillRect(gx - 1, gy - 1, w + 2, 3);
        g.fillStyle(j % 2 ? BLOOD[1]! : BONE[1]!, 0.7 * k).fillRect(gx, gy, w, 1);
      }
      g.fillStyle(BONE[2]!, 0.5 * k).fillRect(Math.round(h.x - h.dir * 2), Math.round(h.y - FACE + 2), 3, 3);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) if (this.ghosts[i]!.age >= this.ghosts[i]!.life) this.ghosts.splice(i, 1);
  }

  event(id: string, x: number, y: number, dir: number): void {
    const fx = this.fx();
    const face: 1 | -1 = dir < 0 ? -1 : 1;
    if (id === 'cut') {
      if (this.arcs.length < 12) this.arcs.push({ x, y, dir: face, kind: Math.abs(dir), age: 0, life: Math.abs(dir) === 9 ? 0.24 : 0.18 });
      if (fx) sparks(fx, x + face * 22, y - CHEST, face > 0 ? 0 : Math.PI, 3, 0.6, CRIMSON);
    } else if (id === 'trail') {
      if (this.ghosts.length < 16) this.ghosts.push({ x, y, dir: face, age: 0, life: 0.18 });
    } else if (id === 'go' || id === 'hop') {
      if (fx) {
        puff(fx, x - face * 6, y - 3, -face * 30, -8, 3, 7, 0.4, SMOKE);
        if (id === 'go') sparks(fx, x, y - 2, face > 0 ? Math.PI : 0, 4, 0.5, CRIMSON);
      }
    } else if (id === 'turn') {
      if (fx) sparks(fx, x, y - 2, -Math.PI / 2, 4, 0.5, CRIMSON);
    } else if (id === 'vanish' || id === 'appear') {
      this.gutter = 1;
      if (fx) {
        puff(fx, x, y - CHEST, 0, -14, 6, 14, 0.7, SMOKE);
        motes(fx, x, y - CHEST, id === 'vanish' ? 8 : 5, CRIMSON, 34, 10);
        if (id === 'vanish') chips(fx, x, y - FACE, 5, MASKS, 0.7, -Math.PI / 2, Math.PI * 1.4, true);
      }
    } else if (id === 'mark') {
      if (fx) motes(fx, x, y - 2, 6, CRIMSON, 20, 12);
    } else if (id === 'throw') {
      if (fx) sparks(fx, x, y, face > 0 ? 0 : Math.PI, 6, 0.7, CRIMSON);
    } else if (id === 'charge') {
      if (fx && !this.reduced()) motes(fx, x + face * 8, y - CHEST - 4, 1, CRIMSON, 18, 6);
    } else if (id === 'phase') {
      this.gutter = 1;
      if (fx) {
        chips(fx, x, y - FACE, 18, MASKS, 1.5, -Math.PI / 2, Math.PI * 2, true);
        motes(fx, x, y - CHEST, 12, CRIMSON, 50, 16);
      }
    }
  }

  beat(): void {
    /* the room's light handles the chamber beats */
  }

  destroy(): void {
    this.shots.destroy();
    this.glow.destroy();
    this.marks.destroy();
    this.candles.destroy();
    this.under.layer.destroy();
    this.over.layer.destroy();
  }
}
