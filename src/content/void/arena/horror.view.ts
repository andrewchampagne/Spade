/**
 * The Void Horror's fight, drawn (VOID stream; chamber 3, `../horror.ts`). From his state each frame: his eye's glow
 * (it swells through the Gaze), the slam's spot (a ring that tightens under falling ink), the shockwaves (ink crests
 * running the floor), the Ink Sweep's reach along the floor, and the Gaze's beam from the eye to wherever it stops.
 * One-shots from his brain: the slam's splash, the waves' ebb, the sweep's smear, the pillars' dust as they rise, the
 * clank of his armoured front, the eye struck, the roar. His shore's sky is violet and teal, so every tell is bone and
 * white on an ink bed, teal only as an accent (the readability rule, `progress/P3-VOID.md`).
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { chips, motes, puff, sparks, type Fx } from '../../../phaser/vfx.ts';
import { VOID } from '../../palettes.ts';
import { FLOOR_Y } from '../chambers.ts';
import { eyeOf, HORROR, type HorrorState } from '../horror.ts';
import { clamp01, liveBoss, pixLine, type FightView } from './fight.view.ts';
import { glowLayer, type GlowLayer } from './glow.view.ts';
import { hex } from './paint.view.ts';

type G = Phaser.GameObjects.Graphics;
const TS = 16;
const R = VOID.ramps;
const BONE = R['bone']!.map(hex);
const TEAL = R['eyeTeal']!.map(hex);
const INK = R['void']!.map(hex)[0]!;
const WHITE = 0xffffff;
const SPRAY = [WHITE, BONE[2]!, TEAL[1]!, TEAL[0]!] as const;
const INKS = [BONE[1]!, INK, INK, TEAL[0]!] as const;
const SMOKE = [BONE[2]!, BONE[1]!, BONE[0]!] as const;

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
  private flare = 0;
  private t = 0;
  private drip = 0;

  constructor(scene: Phaser.Scene, private readonly sim: LevelSim, private readonly fx: () => Fx | null, private readonly reduced: () => boolean, fxOn: boolean) {
    this.under = glowLayer(scene, 58, fxOn, { radius: 9, strength: 1.2, ink: 0.55 });
    this.over = glowLayer(scene, 96, fxOn, { radius: 8, strength: 1.4, ink: 0.85 });
    this.glow = scene.add.graphics();
    this.under.layer.add(this.glow.setDepth(1));
    this.marks = scene.add.graphics();
    this.over.layer.add(this.marks.setDepth(1));
  }

  update(t: number, dt: number): void {
    this.t = t;
    this.glow.clear();
    this.marks.clear();
    this.flare = Math.max(0, this.flare - dt * 2);
    const b = liveBoss<HorrorState>(this.sim, 'v-horror');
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

  /** His eye: a teal glow over the mask of ink, swelling through the Gaze's windup and burning while it looks. */
  private drawEye(b: { x: number; y: number; facing: 1 | -1 }, s: HorrorState): void {
    const e = eyeOf(b as never);
    const x = Math.round(e.x * TS);
    const y = Math.round(e.y * TS);
    const gazing = s.attack.startsWith('gaze');
    const charge = gazing && s.stage === 'windup' ? clamp01(s.t / HORROR.gaze.windup) : gazing && s.stage === 'active' ? 1 : 0;
    const pulse = this.reduced() ? 0 : Math.sin(this.t * 3) * 0.1;
    const r = Math.round(7 + 9 * charge + 6 * this.flare);
    this.glow.fillStyle(TEAL[1]!, 0.18 + 0.25 * charge + pulse * 0.5).fillCircle(x, y, r);
    this.glow.fillStyle(WHITE, 0.15 + 0.5 * charge).fillCircle(x, y, Math.round(r * 0.35));
  }

  /** The slam's spot: a ring on the floor tightening to the strike, ink falling onto it from the tentacle above. */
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
    g.lineStyle(1, late ? WHITE : BONE[2]!, 0.55 + 0.45 * p).strokeEllipse(x, y - 1, r * 2, 6);
    // Its height: the column the tentacle will fill (3 tiles), its edges ticking up as the strike nears.
    const tall = Math.round(HORROR.slam.high * TS * p);
    g.fillStyle(INK, 0.5).fillRect(x - half - 1, y - tall - 1, 3, tall).fillRect(x + half - 2, y - tall - 1, 3, tall);
    g.fillStyle(late ? WHITE : BONE[2]!, 0.5 + 0.4 * p).fillRect(x - half, y - tall, 1, tall).fillRect(x + half - 1, y - tall, 1, tall);
    // Falling ink drops.
    this.drip += dt;
    for (let i = 0; i < 3; i++) {
      const k = ((this.t * 1.6 + i / 3) % 1 + 1) % 1;
      const dy = Math.round(-64 + 64 * k * k);
      const dx = Math.round((i - 1) * half * 0.5);
      g.fillStyle(INK, 0.9).fillRect(x + dx - 2, y + dy - 3, 4, 5);
      g.fillStyle(BONE[1]!, 0.8).fillRect(x + dx - 1, y + dy - 2, 1, 2);
    }
  }

  /** The Ink Sweep's reach: a bone line along the floor (and a dashed edge at its far end), behind him for the second. */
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
    pixLine(g, a, y, z, y, late ? WHITE : BONE[2]!, 0.45 + 0.45 * p, INK, 2);
    for (let yy = y - 4; yy > top; yy -= 6) pixLine(g, z, yy, z, Math.max(top, yy - 3), BONE[2]!, 0.35 + 0.4 * p, INK);
  }

  /** The shockwaves: ink crests with a bone lip and teal spray, steep at their fronts. */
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
        g.fillStyle(u > 0.55 ? WHITE : BONE[2]!, 0.9).fillRect(x + i, y - h - 1, 1, 1);
      }
      if (!this.reduced() && Math.floor(this.t * 30 + w.x) % 3 === 0) g.fillStyle(TEAL[1]!, 0.9).fillRect(x + w.dir * W - 1, y - 18, 2, 2);
    }
  }

  /** The Gaze's beam: an ink bed, a teal body, a white core, from the eye to where it stops; a splash there. */
  private drawBeam(s: HorrorState): void {
    const b = s.beam!;
    const g = this.marks;
    const x0 = b.x0 * TS;
    const y0 = b.y0 * TS;
    const x1 = b.x1 * TS;
    const y1 = b.y1 * TS;
    const flick = this.reduced() ? 0 : Math.floor(this.t * 40) % 2;
    pixLine(g, x0, y0, x1, y1, TEAL[1]!, 0.95, INK, 5 + flick);
    pixLine(g, x0, y0, x1, y1, WHITE, 1, TEAL[1]!, 2);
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
        pixLine(g, a, yy + 4, z, yy, j === 1 ? WHITE : BONE[2]!, 0.9 * k, INK, j === 1 ? 2 : 1);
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
    else if (id === 'block') sparks(fx, x, y, dir > 0 ? Math.PI : 0, 6, 0.7, [WHITE, BONE[2]!, BONE[1]!]);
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
    this.under.layer.destroy();
    this.over.layer.destroy();
  }
}
