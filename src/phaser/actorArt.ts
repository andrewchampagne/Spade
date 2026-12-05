/**
 * Placeholder actor sheets (P2-T07), generated at runtime with frames named `<clip>/<n>` exactly like a built atlas,
 * so a real sheet replaces each by key (`assets/<pack>/atlas/<key>.json`) and the view code does not change:
 *   - `ph-lantern-monk`: the Lantern Monk (§13.6) in letter-art, 32×40 frames, every clip of its def;
 *   - `ph-test-boss`: the test boss, a gilt-edged black card-knight, 40×52;
 *   - `ph-actor-<role>-<size>`: a silhouette box per role and size with an emissive eye (§12.7 readability);
 *   - `proj-<sprite>`: projectiles (the Monk's light orb, generic shots).
 * Flat shading, darkest colour as the outline, no dithering on actors (§1.2 rule 7). The view only.
 */
import type Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

function sheet(scene: Phaser.Scene, key: string, fw: number, fh: number, clips: Readonly<Record<string, number>>, draw: (g: Ctx, clip: string, i: number, ox: number) => void): void {
  if (scene.textures.exists(key)) return;
  const names = Object.entries(clips).flatMap(([c, n]) => Array.from({ length: n }, (_, i) => [c, i] as const));
  const tex = scene.textures.createCanvas(key, fw * names.length, fh);
  if (!tex) return;
  const g = tex.getContext();
  names.forEach(([c, i], k) => {
    g.save();
    g.beginPath();
    g.rect(k * fw, 0, fw, fh);
    g.clip();
    draw(g, c, i, k * fw);
    g.restore();
    tex.add(`${c}/${i}`, 0, k * fw, 0, fw, fh);
  });
  tex.refresh();
}

const art = (g: Ctx, rows: readonly string[], pal: Readonly<Record<string, string>>, x0: number, y0: number): void =>
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const c = pal[ch];
      if (!c) return;
      g.fillStyle = c;
      g.fillRect(x0 + x, y0 + y, 1, 1);
    }),
  );

const rect = (g: Ctx, x: number, y: number, w: number, h: number, c: string): void => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

// ---- The Lantern Monk (§13.6): pale crystal robes, hood shadow, cyan eyes, a brass lantern on a chain-staff, club hem.
const MONK_PAL: Readonly<Record<string, string>> = {
  o: '#1d1030', H: '#b48cf0', h: '#7c4fc0', s: '#4b2a7a', S: '#2a1648', e: '#a8fff0', R: '#b48cf0', r: '#7c4fc0', c: '#5fe3d2',
};
/** 20×30, facing right, the bottom row on the feet. */
const MONK_BODY = [
  '........oooo........',
  '......ooHHHHoo......',
  '.....oHHHHHHHHo.....',
  '....oHHHHHHHHhho....',
  '....oHHHHhSSSShho...',
  '...oHHHHhSSSSSSho...',
  '...oHHHHhSSSeSeho...',
  '...oHHHHhSSSSSSho...',
  '...oHHHHHhSSSShho...',
  '..ooHHHHHHhhhhhoo...',
  '..oRRHHHHHHhhhhhRo..',
  '.oRRRRRRRRrrrrrrro..',
  '.oRRRRRRRrrrrrrrro..',
  '.oRRRRRRRrrrrrrrro..',
  '.oRRRRRRrrrrrrrrro..',
  '.oRRRRRRrrrrrrrrro..',
  '.oRRRRRRrrrrrrrrrro.',
  '.oRRRRRRrrrrrrrrrro.',
  'oRRRRRRRrrrrrrrrrro.',
  'oRRRRRRrrrrrrrrrrro.',
  'oRRRRRRrrrrrrrrrrro.',
  'oRRRRRRrrrrrrrrrrro.',
  'oRRRRRrrrrrrrrrrrro.',
  'oRRRRRrrrrrrrrrrrrro',
  'oRRRRRrrrrrrrrrrrrro',
  'oRRRRrrrrrrrrrrrrrro',
  'orcrrcrrcrrcrrcrrrro',
  'osssssssssssssssssso',
  'oossssssssssssssssoo',
  '.oooooooooooooooooo.',
];
const MONK_CLIPS = { idle: 4, move: 6, windup: 2, attack: 2, recover: 2, hurt: 1, death: 4 } as const;
const FW = 32;
const FH = 40;
/** Lantern position (top-left, px in the frame) per clip and frame; the staff runs from the hand down to the floor. */
function lanternAt(clip: string, i: number): { x: number; y: number; staff: boolean } {
  switch (clip) {
    case 'windup':
      return i === 0 ? { x: 22, y: 4, staff: true } : { x: 19, y: 0, staff: true };
    case 'attack':
      return { x: 26, y: 8 + i * 2, staff: false };
    case 'recover':
      return { x: 23, y: 26, staff: true };
    case 'death':
      return { x: 24, y: 34, staff: false };
    default:
      return { x: 23, y: 16 + (clip === 'idle' ? [0, 1, 1, 0][i]! : i % 2), staff: true };
  }
}

function drawLantern(g: Ctx, x: number, y: number): void {
  rect(g, x + 2, y - 1, 1, 1, '#5e4232'); // ring
  rect(g, x, y, 5, 1, '#7a3e12');
  rect(g, x, y + 1, 5, 4, '#c26a1e');
  rect(g, x + 1, y + 1, 3, 3, '#ffd98a');
  rect(g, x + 2, y + 2, 1, 1, '#ffffff');
  rect(g, x, y + 5, 5, 1, '#7a3e12');
}

function drawMonk(g: Ctx, clip: string, i: number, ox: number): void {
  const bx = ox + 6;
  const by = FH - 30;
  const l = lanternAt(clip, i);
  if (clip === 'death') {
    // Crumpling: the robe sinks row by row; the lantern lies shattered on the floor.
    const sink = [2, 6, 12, 18][i]!;
    art(g, MONK_BODY.slice(0, 26 - sink).concat(MONK_BODY.slice(26)), MONK_PAL, bx, by + sink);
    rect(g, ox + l.x, FH - 2, 6, 1, '#7a3e12');
    rect(g, ox + l.x + 1, FH - 3, 2, 1, i < 2 ? '#ffd98a' : '#c26a1e');
    return;
  }
  const bob = clip === 'move' ? i % 2 : 0;
  art(g, MONK_BODY, MONK_PAL, bx, by + bob);
  if (clip === 'move') {
    // Alternating hem: the robe swings.
    rect(g, bx + (i % 3) * 5 + 2, FH - 2, 3, 1, '#2a1648');
  }
  // The chain-staff (front hand at the robe's front edge).
  const hx = ox + l.x + 2;
  if (l.staff) rect(g, ox + 24, Math.min(l.y + 6, by + 12), 1, FH - Math.min(l.y + 6, by + 12) - 1, '#5e4232');
  if (clip === 'attack') rect(g, bx + 16, by + 12, ox + l.x - (bx + 16), 2, '#7c4fc0'); // the arm, thrust out
  rect(g, hx, l.y - 3, 1, 3, '#3e2a24'); // chain
  drawLantern(g, ox + l.x, l.y);
}

// ---- The test boss: a black card-knight edged in gilt, a spade crest, an ember eye, a blade.
const BOSS_W = 40;
const BOSS_H = 52;
const BOSS_CLIPS = { idle: 1, move: 2, windup: 1, attack: 1, recover: 1, roar: 1, death: 1 } as const;
function drawBoss(g: Ctx, clip: string, i: number, ox: number): void {
  const ink = '#0d0a10';
  const body = '#1d1628';
  const gilt = '#e6c27a';
  const x = ox + 6;
  const top = BOSS_H - 44;
  const sink = clip === 'death' ? 10 : clip === 'windup' ? 2 : 0;
  const y = top + sink;
  // Legs, body (a card), shoulders, head with a spade crest.
  rect(g, x + 7, BOSS_H - 10, 5, 10, ink);
  rect(g, x + 16, BOSS_H - 10, 5, 10, ink);
  rect(g, x + 8, BOSS_H - 9, 3, 8, body);
  rect(g, x + 17, BOSS_H - 9, 3, 8, body);
  if (clip === 'move') rect(g, x + (i ? 6 : 15), BOSS_H - 2, 7, 2, ink);
  rect(g, x + 2, y + 12, 24, 24, ink);
  rect(g, x + 3, y + 13, 22, 22, body);
  rect(g, x + 4, y + 14, 20, 1, gilt);
  rect(g, x + 4, y + 33, 20, 1, gilt);
  rect(g, x + 4, y + 14, 1, 20, gilt);
  rect(g, x + 23, y + 14, 1, 20, gilt);
  rect(g, x + 12, y + 20, 4, 6, gilt); // the pip on its chest
  rect(g, x + 11, y + 22, 6, 3, gilt);
  rect(g, x + 7, y + 2, 14, 11, ink);
  rect(g, x + 8, y + 3, 12, 9, body);
  rect(g, x + 12, y - 3, 4, 5, ink); // spade crest
  rect(g, x + 11, y - 1, 6, 3, ink);
  rect(g, x + 13, y - 2, 2, 3, gilt);
  rect(g, x + 8, y + 3, 12, 1, gilt); // a gilt rim on the helm (§12.7: readable on the dark)
  rect(g, x + 8, y + 3, 1, 9, gilt);
  rect(g, x + 2, y + 12, 24, 1, '#8f7a4a');
  rect(g, x + 15, y + 6, 3, 2, clip === 'roar' ? '#ffffff' : '#ff8a3a'); // the eye
  // The blade: low (idle), raised (windup), thrust (attack), dragging (recover).
  const blade = (bx: number, by: number, w: number, h: number): void => {
    rect(g, bx - 1, by - 1, w + 2, h + 2, ink);
    rect(g, bx, by, w, h, '#b8c4e8');
  };
  if (clip === 'windup') blade(x + 26, y - 6, 2, 20);
  else if (clip === 'attack') blade(x + 26, y + 18, 8, 2);
  else if (clip === 'recover') blade(x + 26, BOSS_H - 4, 7, 2);
  else if (clip !== 'death') blade(x + 26, y + 16, 2, 16);
}

// ---- Generic silhouettes per role and size (placeholders for every unregistered enemy).
const ROLE_COLOR: Readonly<Record<string, string>> = {
  crawler: '#3f4f7a', flitter: '#5d587f', ranged: '#7c4fc0', sentinel: '#46434f', warden: '#7a3e12',
  brute: '#5e4232', elite: '#8e3039', minion: '#2f3a60', hazard: '#6b6775',
};
const SIZE_PX: Readonly<Record<string, readonly [number, number]>> = { S: [14, 14], M: [20, 30], L: [48, 44], XL: [96, 64] };

/** Makes the placeholder texture for an actor's sheet key (if it is one of ours) and returns the key to use. */
export function placeholderSheet(scene: Phaser.Scene, defId: string, sheetKey: string, clips: readonly string[]): string {
  if (defId === 'lantern-monk') {
    sheet(scene, 'ph-lantern-monk', FW, FH, MONK_CLIPS, drawMonk);
    return 'ph-lantern-monk';
  }
  const m = /^ph-actor-([a-z]+)-(S|M|L|XL)$/.exec(sheetKey);
  if (!m) {
    sheet(scene, 'ph-test-boss', BOSS_W, BOSS_H, BOSS_CLIPS, drawBoss);
    return 'ph-test-boss';
  }
  const [w, h] = SIZE_PX[m[2]!]!;
  const color = ROLE_COLOR[m[1]!] ?? '#46434f';
  const all = Object.fromEntries([...new Set(['idle', ...clips])].map((c) => [c, 1]));
  sheet(scene, sheetKey, w + 2, h + 2, all, (g, _c, _i, ox) => {
    rect(g, ox, 1, w + 2, h + 1, '#0d0a10');
    rect(g, ox + 1, 2, w, h - 1, color);
    rect(g, ox + 1, 2, w, 1, '#8f8a99'); // a rim on top
    const ex = ox + Math.round(w * 0.7);
    rect(g, ex, 2 + Math.max(2, Math.round(h * 0.25)), 2, 2, '#fff4c8'); // the emissive eye
  });
  return sheetKey;
}

/** Projectile textures: `proj-<sprite>` (the Monk's 8×8 light orb; a 6×6 glint shot otherwise). */
export function projectileTexture(scene: Phaser.Scene, sprite: string): string {
  const key = `proj-${sprite}`;
  if (scene.textures.exists(key)) return key;
  const orb = sprite === 'lantern-monk-orb';
  const n = orb ? 8 : 6;
  const tex = scene.textures.createCanvas(key, n, n);
  if (!tex) return key;
  const g = tex.getContext();
  if (orb) {
    rect(g, 2, 0, 4, 8, '#c26a1e');
    rect(g, 0, 2, 8, 4, '#c26a1e');
    rect(g, 1, 1, 6, 6, '#f0a33a');
    rect(g, 2, 1, 4, 6, '#ffd98a');
    rect(g, 1, 2, 6, 4, '#ffd98a');
    rect(g, 3, 2, 2, 2, '#ffffff');
  } else {
    const c = sprite === 'boss-shot' ? '#b04cff' : '#f0a33a';
    rect(g, 1, 0, 4, 6, '#0d0a10');
    rect(g, 0, 1, 6, 4, '#0d0a10');
    rect(g, 1, 1, 4, 4, c);
    rect(g, 2, 2, 2, 2, '#fff4c8');
  }
  tex.refresh();
  return key;
}

/** A soft additive glow dot (`ActorView.glow`), radius px, stepped rings (no smooth gradient). */
export function glowTexture(scene: Phaser.Scene, r: number): string {
  const key = `actor-glow-${r}`;
  if (scene.textures.exists(key)) return key;
  const s = 2 * r + 1;
  const tex = scene.textures.createCanvas(key, s, s);
  if (!tex) return key;
  const g = tex.getContext();
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - r, y - r) / (r + 0.5);
      if (d > 1) continue;
      const a = d < 0.35 ? 0.9 : d < 0.7 ? 0.45 : 0.18;
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(x, y, 1, 1);
    }
  tex.refresh();
  return key;
}
