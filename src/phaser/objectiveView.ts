/**
 * The objective kit's view (P2-T08; DESIGN_BIBLE §5.4, §6.2–§6.3): seals (riding their Pip-Bearer, or where it
 * dropped them), nests (a pulsing pod that wobbles before a hatch), urns, the exit index (sealed → open), the
 * rank-7 front for each suit (placeholder looks), and the terrain refresh when a `%` wall breaks or an actor edits
 * a tile. Plus the kit's VFX (spawn glow, urn and wall breaks, hatches). Placeholder art, drawn on canvases at 1×;
 * streams reskin through `BiomeDef.skins`. It only reads the sim.
 */
import Phaser from 'phaser';
import { blobAt } from '../sim/level/breakables.ts';
import { FRAME } from '../sim/level/build.ts';
import type { LevelSim } from '../sim/level/sim.ts';
import { chips, motes, puff, RAMP, registerVfx } from './vfx.ts';

const TS = 16;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number): CanvasRenderingContext2D | null {
  if (scene.textures.exists(key)) return null;
  return scene.textures.createCanvas(key, w, h)?.getContext() ?? null;
}

/** The nest pod (16×16): idle, wobble (squashed), broken shell. A dark pod around a cyan seal-heart. */
function makeNest(scene: Phaser.Scene, key: string): void {
  const g = canvas(scene, key, 48, 16);
  if (!g) return;
  const f = (x: number, y: number, w: number, h: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const pod = (ox: number, squash: number): void => {
    const rows = [[6, 4], [4, 8], [3, 10], [2, 12], [2, 12], [1, 14], [1, 14], [1, 14], [1, 14], [2, 12], [2, 12], [3, 10]];
    rows.forEach(([x, w], i) => f(ox + x! - (i > 5 ? squash : 0), 4 + i - squash, w! + (i > 5 ? 2 * squash : 0), 1, i < 2 ? '#4a3a58' : '#2a2034'));
    f(ox + 1, 15, 14, 1, '#14101c');
    f(ox + 6, 8 - squash, 4, 4, '#a8fff0');
    f(ox + 7, 9 - squash, 2, 2, '#ffffff');
    f(ox + 4, 6 - squash, 1, 2, '#6a5a80');
    f(ox + 11, 7 - squash, 1, 3, '#6a5a80');
  };
  pod(0, 0);
  pod(16, 1);
  // Broken: the lower shell and a few shards.
  f(33, 12, 14, 3, '#2a2034');
  f(33, 15, 14, 1, '#14101c');
  f(34, 10, 2, 2, '#2a2034');
  f(44, 9, 2, 3, '#2a2034');
  f(39, 11, 2, 1, '#4a3a58');
  (scene.textures.get(key) as Phaser.Textures.CanvasTexture).refresh();
  const tex = scene.textures.get(key);
  tex.add('idle', 0, 0, 0, 16, 16);
  tex.add('wobble', 0, 16, 0, 16, 16);
  tex.add('broken', 0, 32, 0, 16, 16);
}

/** The urn (12×14): a clay pot with a gilt rim. */
function makeUrn(scene: Phaser.Scene, key: string): void {
  const g = canvas(scene, key, 12, 14);
  if (!g) return;
  const f = (x: number, y: number, w: number, h: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  f(3, 0, 6, 1, '#c9a352');
  f(4, 1, 4, 2, '#4a3028');
  [[2, 8], [1, 10], [1, 10], [1, 10], [1, 10], [2, 8], [2, 8], [3, 6], [3, 6]].forEach(([x, w], i) => f(x!, 3 + i, w!, 1, '#7a5040'));
  f(2, 4, 1, 4, '#a06a50');
  f(1, 6, 10, 1, '#c9a352');
  f(3, 12, 6, 2, '#3a241e');
  (scene.textures.get(key) as Phaser.Textures.CanvasTexture).refresh();
}

/** Per-suit looks for the rank-7 front (BIBLE §6.3; placeholders until the streams' skins). */
const FRONT: Readonly<Record<string, { body: number; edge: number; tip: number; fleck: number }>> = {
  C: { body: 0x06050a, edge: 0x1a2a3a, tip: 0x6fe8e0, fleck: 0xa8fff0 }, // Rising Dark: ink water, cyan eyes
  S: { body: 0xd4d2de, edge: 0x8c86a8, tip: 0xf4f2fa, fleck: 0x0d0a10 }, // Cloudbank: white cloud, ink hands
  D: { body: 0x5a0e16, edge: 0xb02a1c, tip: 0xffb04a, fleck: 0xffe08a }, // Wildfire: crimson flame
  H: { body: 0x4e4652, edge: 0x7a7080, tip: 0xe8e8f0, fleck: 0xb8b0c0 }, // Rockslide: rock and snow
};

export class ObjectiveView {
  private readonly seals: Phaser.GameObjects.Image[];
  private readonly nests: Phaser.GameObjects.Image[];
  private readonly urns: Phaser.GameObjects.Image[];
  private readonly exit: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  /** The W key cap over the open gate while Nil stands in it (above the light layer, so it reads in the dark). */
  private readonly cap: Phaser.GameObjects.Graphics;
  /** 1 where terrain is drawn now (the refresh compares against it). */
  private readonly drawn: Uint8Array;
  private readonly watch: [number, number][] = [];
  private tileVersion = 0;
  private wasOpen = false;
  private openAt = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly sim: LevelSim,
    private readonly terrain: Phaser.Tilemaps.TilemapLayer,
    private readonly back: Phaser.Tilemaps.TilemapLayer,
    private readonly backFrame: (x: number, y: number) => number,
  ) {
    makeNest(scene, 'ph-nest');
    makeUrn(scene, 'ph-urn');
    const level = sim.level;
    const o = sim.objectives;
    this.seals = level.seals.map((s) => scene.add.image(s.x * TS + TS / 2, (s.y + 1) * TS, 'ph-seal', 'whole').setOrigin(0.5, 1).setDepth(50).setVisible(s.kind !== 'nest'));
    this.nests = o.nests.list.map((n) => scene.add.image(n.x * TS + TS / 2, (n.y + 1) * TS, 'ph-nest', 'idle').setOrigin(0.5, 1).setDepth(50));
    this.urns = o.breakables.urns.map((u) => scene.add.image(u.x * TS + TS / 2, (u.y + 1) * TS, 'ph-urn').setOrigin(0.5, 1).setDepth(49));
    this.exit = scene.add.graphics().setDepth(45);
    this.front = scene.add.graphics().setDepth(92);
    this.cap = scene.add.graphics().setDepth(95);
    this.drawn = new Uint8Array(level.w * level.h);
    for (let i = 0; i < level.blob.length; i++) this.drawn[i] = level.blob[i] !== 255 ? 1 : 0;
    for (const w of o.breakables.walls) for (const c of w.cells) this.watch.push([c[0], c[1]]);
    this.wasOpen = sim.state.objective.exitOpen;
  }

  /**
   * Holes in the darkness (presentation only, ARCHITECTURE §4.2): every standing seal and nest glows (§1.2 rule 3,
   * objectives read at a glance), the open exit glows gilt. `disc(r)` gives the light-disc texture key.
   */
  drawLights(rt: Phaser.GameObjects.RenderTexture, cam: Phaser.Cameras.Scene2D.Camera, disc: (r: number) => string): void {
    const st = this.sim.state;
    const o = this.sim.objectives;
    const put = (x: number, y: number, r: number, tint: number): void =>
      void rt.draw(disc(r), Math.round(x - cam.scrollX - r), Math.round(y - cam.scrollY - r), 1, tint);
    this.sim.level.seals.forEach((s, i) => {
      if (!st.sealsStanding[i]) return;
      const img = s.kind === 'nest' ? this.nests[o.nests.list.findIndex((n) => n.seal === i)] : this.seals[i];
      if (img) put(img.x, img.y - 8, 28, s.kind === 'nest' ? 0x9ff0e8 : 0xcff8f0);
    });
    if (st.objective.exitOpen) {
      const e = this.sim.level.exit;
      put((e.x + e.w / 2) * TS, (e.y + e.h / 2) * TS, 48, 0xffe8b0);
    }
  }

  /** Re-blobs the 3×3 around a cell whose terrain changed; a cell that became air gets its backwall. */
  private refresh(x: number, y: number): void {
    const level = this.sim.level;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const cx = x + dx;
        const cy = y + dy;
        if (cx < 0 || cy < 0 || cx >= level.w || cy >= level.h) continue;
        const b = blobAt(level.map, cx, cy);
        this.drawn[cy * level.w + cx] = b !== 255 ? 1 : 0;
        if (b === 255) this.terrain.removeTileAt(cx, cy);
        else this.terrain.putTileAt(1 + b, cx, cy);
      }
    if (blobAt(level.map, x, y) === 255 && !this.back.getTileAt(x, y)) this.back.putTileAt(1 + this.backFrame(x, y), x, y);
  }

  update(frames: number, alpha: number): void {
    const { sim } = this;
    const level = sim.level;
    const st = sim.state;
    const o = sim.objectives;

    // Terrain: walls that broke, cells actors edited (`setTile`).
    if (st.tileVersion !== this.tileVersion) {
      this.tileVersion = st.tileVersion;
      for (const [x, y] of st.tileEdits) if (!this.watch.some(([a, b]) => a === x && b === y)) this.watch.push([x, y]);
    }
    for (const [x, y] of this.watch) {
      const now = blobAt(level.map, x, y) !== 255 ? 1 : 0;
      if (now !== this.drawn[y * level.w + x]) this.refresh(x, y);
    }

    // Seals: whole or broken where they lie; a carried seal rides on its bearer's back (interpolated).
    level.seals.forEach((s, i) => {
      if (s.kind === 'nest') return;
      const img = this.seals[i]!;
      const b = o.bearers.find((x) => x.seal === i && x.carrying);
      const a = b ? st.actors.find((x) => x.uid === b.uid) : undefined;
      if (a) {
        const ax = a.prevX + (a.x - a.prevX) * alpha;
        const ay = a.prevY + (a.y - a.prevY) * alpha;
        const shiver = b!.cowering ? (frames >> 2) % 2 : 0;
        img.setPosition(Math.round(ax * TS) + shiver, Math.round(ay * TS - a.hitbox.h + 4)).setFrame('whole').setDepth(62).setVisible(!a.dead);
        return;
      }
      const p = st.objective.sealPos[i]!;
      img.setPosition(p.x * TS + TS / 2, (p.y + 1) * TS).setDepth(50).setVisible(true).setFrame(st.sealsStanding[i] ? 'whole' : 'broken');
    });
    // Nests: a slow pulse; the wobble before a hatch; white on a hit; the shell once broken.
    o.nests.list.forEach((n, i) => {
      const img = this.nests[i]!;
      if (!st.sealsStanding[n.seal]) {
        img.setFrame('broken').clearTint().setX(n.x * TS + TS / 2);
        return;
      }
      const wob = o.nests.wobbling(n);
      img.setFrame(wob && (frames >> 2) % 2 ? 'wobble' : 'idle');
      img.setX(n.x * TS + TS / 2 + (wob ? ((frames >> 1) % 3) - 1 : 0));
      if (n.flash > 0) img.setTintFill(0xffffff);
      else img.setTint(Math.sin(frames / 18) > 0.6 ? 0xd8fff8 : 0xffffff);
    });
    o.breakables.urns.forEach((u, i) => this.urns[i]!.setVisible(!u.broken));

    // The exit index: sealed = dim and barred; open = a pulsing gilt portal (and a flare the moment it opens).
    const open = st.objective.exitOpen;
    if (open && !this.wasOpen) this.openAt = frames;
    this.wasOpen = open;
    const e = level.exit;
    const ex = e.x * TS;
    const ey = e.y * TS;
    const ew = e.w * TS;
    const eh = e.h * TS;
    const g = this.exit.clear();
    if (!open) {
      g.fillStyle(0x0d0a10, 0.35).fillRect(ex + 4, ey + 4, ew - 8, eh - 4);
      g.lineStyle(1, 0x6a5a40, 0.9).strokeRect(ex + 4.5, ey + 4.5, ew - 9, eh - 5);
      // Bars and a seal-lock in the middle.
      g.fillStyle(0x4a4038, 1);
      for (let x = ex + 10; x < ex + ew - 6; x += 8) g.fillRect(x, ey + 6, 2, eh - 7);
      g.fillStyle(0x8a7a50, 1).fillRect(ex + ew / 2 - 4, ey + eh / 2 - 4, 8, 8);
      g.fillStyle(0x0d0a10, 1).fillRect(ex + ew / 2 - 1, ey + eh / 2 - 2, 2, 4);
    } else {
      const pulse = 0.45 + 0.15 * Math.sin(frames / 9);
      g.fillStyle(0xf0d38a, pulse * 0.5).fillRect(ex + 2, ey + 2, ew - 4, eh - 2);
      g.fillStyle(0xfff4c8, pulse).fillRect(ex + 8, ey + 8, ew - 16, eh - 8);
      g.lineStyle(1, 0xf0d38a, 1).strokeRect(ex + 2.5, ey + 2.5, ew - 5, eh - 3);
      // Rising motes.
      g.fillStyle(0xfff4c8, 1);
      for (let k = 0; k < 6; k++) {
        const t = ((frames + k * 23) % 90) / 90;
        g.fillRect(ex + 6 + ((k * 7) % (ew - 12)), Math.round(ey + eh - 4 - t * (eh - 8)), 1, 1);
      }
      const since = frames - this.openAt;
      if (since < 40) g.lineStyle(2, 0xfff4c8, 1 - since / 40).strokeRect(ex - since / 2, ey - since / 2, ew + since, eh + since);
    }
    // Nil in the open gate: a bobbing W cap in the gate, over his head (the user, 2026-12-09: W leaves, touching no
    // longer does). Anchored to the gate, not to Nil, so it never jitters; his hood tip is at most 30 px over the floor.
    const c = this.cap.clear();
    if (st.atExit) drawKeyCap(c, Math.round(ex + ew / 2) - 6, ey + eh - 46 - (Math.floor(frames / 30) % 2), W_GLYPH);

    // The rank-7 front: a body from its surface to the card's edge, a ragged lit rim, flecks (eyes, hands, embers).
    const f = this.front.clear();
    const th = o.threat?.state;
    if (th && th.phase !== 'asleep' && th.phase !== 'gone') {
      const look = FRONT[th.suit] ?? FRONT['C']!;
      const below = th.from === 'below';
      // Inside the card: the gilt frame stays on top of it.
      const X0 = FRAME * TS;
      const W = (level.w - FRAME) * TS;
      const H = (level.h - FRAME) * TS;
      const surf = Math.round(th.front * TS);
      for (let x = X0; x < W; x += 4) {
        const wave = Math.round(2.5 * Math.sin(frames / 14 + x / 19) + 1.5 * Math.sin(frames / 7 - x / 7));
        const top = below ? Math.max(X0, surf + wave) : X0;
        const bot = below ? H : Math.min(H, surf - wave);
        if (bot <= top) continue;
        f.fillStyle(look.body, 1).fillRect(x, top, 4, bot - top);
        f.fillStyle(look.edge, 1).fillRect(x, below ? top : bot - 3, 4, 3);
        f.fillStyle(look.tip, 1).fillRect(x, below ? top : bot - 1, 4, 1);
      }
      f.fillStyle(look.fleck, 1);
      for (let k = 0; k < Math.floor((W - X0) / 40); k++) {
        const x = X0 + ((k * 37 + Math.floor(frames / 3)) % (W - X0 - 6));
        const d = 6 + ((k * 13) % 24);
        const y = below ? surf + d : surf - d;
        if (y > X0 && y < H && (frames + k * 11) % 120 < 100) {
          f.fillRect(x, y, 2, 1);
          if (th.suit === 'C') f.fillRect(x + 4, y, 2, 1); // a pair of eyes
        }
      }
    }
  }
}

/** A 5×7 "W" for the gate's key cap. */
const W_GLYPH = ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'];

/** A 13×11 gilt key cap with a glyph (the interactables' F cap's look, one px wider for the W). */
function drawKeyCap(g: Phaser.GameObjects.Graphics, x: number, y: number, glyph: readonly string[]): void {
  g.fillStyle(0x0d0a10, 1).fillRect(x - 1, y - 1, 15, 13);
  g.fillStyle(0xc9a352, 1).fillRect(x, y, 13, 11);
  g.fillStyle(0x0d0a10, 1).fillRect(x + 1, y + 1, 11, 9);
  g.fillStyle(0x8a6a2a, 1).fillRect(x + 1, y + 10, 11, 1);
  g.fillStyle(0xfff4c8, 1);
  glyph.forEach((row, dy) => [...row].forEach((ch, dx) => {
    if (ch === 'X') g.fillRect(x + 4 + dx, y + 2 + dy, 1, 1);
  }));
}

// ---- The kit's VFX (sim `vfx` events; view-only randomness is fine here).
const OBJ_PAL = { glow: 0xf0d38a, glint: 0xfff4c8, cyan: 0xa8fff0, clay: 0x7a5040, gilt: 0xc9a352, rock: 0x6a6070, dust: 0x9a9090, pod: 0x4a3a58 };

// An arena spawn point: 0.6 s of converging rings and rising sparks over the cell, then the enemy appears.
// Re-juiced by PARTICLES (P3-PX-T05): shards that bounce and settle, dust puffs, light, kicks and rumble.
registerVfx('arena.glow', (fx, x, y) => {
  for (let k = 0; k < 3; k++) fx.ring(x, y - 10, 14 - k * 3, 2, k === 0 ? OBJ_PAL.glint : OBJ_PAL.glow, 0.6 - k * 0.12);
  fx.burst(x, y - 2, { n: 18, ramp: RAMP.gilt, speed: [10, 40], angle: -Math.PI / 2, spread: 0.8, life: [0.3, 0.6], g: -40, jitter: 6, glow: 1 });
  fx.star(x, y - 10, 4, OBJ_PAL.glint, 0.6);
  fx.light(x, y - 10, 36, 0xffe0a8, 0.35);
});
registerVfx('arena.clear', (fx, x, y) => {
  fx.shock(x, y, 140, OBJ_PAL.glow, 0.6, 200);
  fx.ring(x, y, 4, 60, OBJ_PAL.glint, 0.5);
  motes(fx, x, y, 16, RAMP.gilt, 30, 40);
  fx.light(x, y, 120, 0xfff4c8, 0.5);
  fx.juice.rumble(0.4, 0.5, 220);
});
registerVfx('urn.break', (fx, x, y) => {
  chips(fx, x, y, 14, [0xb07a5a, OBJ_PAL.clay, 0x4a2a20], 1);
  fx.burst(x, y, { n: 6, ramp: RAMP.gilt, speed: [40, 110], angle: -Math.PI / 2, spread: 1.3, life: [0.3, 0.6], g: 400, glow: 1 });
  puff(fx, x, y + 2, 0, -8, 2, 5, 0.4);
  fx.juice.rumble(0.2, 0.4, 70);
});
registerVfx('wall.chip', (fx, x, y) => {
  chips(fx, x, y, 6, fx.ground, 0.7);
  puff(fx, x, y, 0, -6, 1, 3, 0.3);
  fx.juice.rumble(0.25, 0.2, 60);
});
registerVfx('wall.break', (fx, x, y) => {
  chips(fx, x, y, 14, fx.ground, 1.2);
  fx.burst(x, y, { n: 10, ramp: fx.ground, speed: [30, 110], life: [0.5, 0.9], g: 380, sizes: [[3, 3], [2, 2]], jitter: 6, bounce: 0.3, lit: true });
  for (const s of [-1, 1]) puff(fx, x + s * 4, y, s * 24, -10, 3, 7, 0.55);
  fx.juice.kick(0, 2);
  fx.juice.rumble(0.6, 0.4, 200);
});
registerVfx('nest.hatch', (fx, x, y) => {
  chips(fx, x, y, 10, [0x6a5a7a, OBJ_PAL.pod, 0x2a2034], 0.9);
  fx.burst(x, y, { n: 10, ramp: RAMP.cyan, cool: 0.4, speed: [40, 100], angle: -Math.PI / 2, spread: 1.6, life: [0.3, 0.6], g: 300, bounce: 0.3, glow: 1 });
  fx.ring(x, y, 2, 14, OBJ_PAL.cyan, 0.25);
  fx.light(x, y, 30, 0xc8fff6, 0.25);
  fx.juice.rumble(0.2, 0.3, 90);
});
registerVfx('seal.drop', (fx, x, y) => {
  fx.star(x, y, 5, OBJ_PAL.glint, 0.15);
  fx.ring(x, y, 2, 14, OBJ_PAL.glow, 0.3);
  motes(fx, x, y, 6, RAMP.cyan, 24, 4);
  fx.light(x, y, 30, 0xc8fff6, 0.3);
});
