/**
 * The God of Spades (VOID stream): the final boss, the Dealer revealed. Code-painted by `assets/void/gen/god.ts`;
 * this file lists each clip's poses. 176×200 frames (the user, 2026-12-12: "a higher definition final boss"), facing
 * right, the hurtbox's foot line at y = 190 on x = 88; flames trail up to 9 px below. 16 colours: the void ramp, gold,
 * void-fire, bone, the ember eyes, the glint.
 *
 * Smooth motion (the user, 2026-12-09: "give him smoother animations"): each clip is tweened between key poses
 * (`mix`), so a move eases in and out over many frames instead of snapping between two. The arms are a two-joint rig
 * (shoulder and elbow angles), so a tween swings them in arcs. A breathing idle whose head trails the body and whose
 * veins pulse; the Deal's dip and rise; the throw's follow-through and a settle that lands exactly on the idle's first
 * frame; Hellfire's summon, its channelling loop and the lowering of his arms; the roar's crouch and burst. The figure
 * moves by whole pixels (bob, head); limbs, talons, rags and flames move freely.
 *
 * Quicker, an assassin's motion (the user, 2026-12-12: "more fluid and quick, like fighting a queen assassin but a
 * little slower"): sharper eases (`snap`) and an overshoot (`back`) for follow-through, faster clips (`god.ts` MOVES),
 * and the stalk's clips: `swoop` (leaning into a dash, arms and rags streaming back), `blinkOut` and `blinkIn` (he
 * folds into a sliver of void-fire and out again).
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { encode, GOD_PALETTE, H, paintPose, W, type Arm, type Pose } from '../gen/god.ts';

type P2 = readonly [number, number];
const PI = Math.PI;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lp = (a: P2, b: P2, t: number): P2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** Ease in and out; ease out. */
const smooth = (t: number): number => t * t * (3 - 2 * t);
const out = (t: number): number => 1 - (1 - t) * (1 - t);
/** A sharp ease out (most of the move in the first frames); and one that overshoots a little and comes back. */
const snap = (t: number): number => 1 - (1 - t) ** 3;
const back = (t: number): number => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** The elbows fold mid-swing (by sin πt), so an arm passing level keeps its talons inside the frame. */
const fold = (p: Pose, t: number, k = 0.9): Pose => ({ ...p, right: { ...p.right, ea: p.right.ea + Math.sin(PI * t) * k }, left: { ...p.left, ea: p.left.ea - Math.sin(PI * t) * k } });
const mixArm = (a: Arm, b: Arm, t: number): Arm => ({ sa: lerp(a.sa, b.sa, t), ea: lerp(a.ea, b.ea, t), ha: lerp(a.ha, b.ha, t), hand: t < 0.5 ? a.hand : b.hand });

/** A pose between a and b: the figure to whole pixels, the limbs, rags and flames free; the rest switches halfway. */
function mix(a: Pose, b: Pose, t: number): Pose {
  const h = lp(a.head ?? [0, 0], b.head ?? [0, 0], t);
  return {
    ...(t < 0.5 ? a : b),
    bob: Math.round(lerp(a.bob, b.bob, t)),
    lean: Math.round(lerp(a.lean, b.lean, t)),
    head: [Math.round(h[0]), Math.round(h[1])],
    tilt: lerp(a.tilt ?? 0, b.tilt ?? 0, t),
    right: mixArm(a.right, b.right, t),
    left: mixArm(a.left, b.left, t),
    flare: lp(a.flare ?? [0, 0], b.flare ?? [0, 0], t),
    wisp: lerp(a.wisp, b.wisp, t),
    lift: lerp(a.lift ?? 0, b.lift ?? 0, t),
    vein: lerp(a.vein ?? 0.3, b.vein ?? 0.3, t),
  };
}

// ── idle: 12 frames, a predator's ready sway (the body rises 3 px and rocks forward, the head trails it a frame, the
// talons flex, the veins pulse) ──
const IDLE_N = 12;
const breath = (k: number): number => -Math.round(1.5 * (1 - Math.cos((2 * PI * k) / IDLE_N)));
function idle(f: number): Pose {
  const th = (2 * PI * f) / IDLE_N;
  const bob = breath(f);
  return {
    bob,
    lean: Math.round(1 + Math.sin(th - 0.6)),
    head: [0, Math.max(-1, Math.min(1, breath(f - 1) - bob))],
    tilt: 0.04 + Math.sin(th + 0.8) * 0.035,
    eyes: 'steady',
    right: { sa: 1.02 + Math.sin(th) * 0.06, ea: 0.6 + Math.sin(th - 0.7) * 0.1, ha: 0.15 + Math.sin(th - 1.2) * 0.18, hand: 'claw' },
    left: { sa: 2.09 - Math.sin(th + 0.5) * 0.05, ea: -0.55 - Math.sin(th + 0.2) * 0.08, ha: -0.15 - Math.sin(th - 0.4) * 0.14, hand: 'claw' },
    flare: [Math.round(2 + Math.sin(th) * 1.5), Math.round(1 + Math.sin(th + 1.5) * 1.2)],
    wisp: f / 3,
    vein: 0.22 + 0.12 * (1 - Math.cos(th)),
  };
}
const REST = idle(0);

// ── the Deal: a dip, the card drawn up in his talons, a held glint; the throw, its follow-through, the settle ──
const DIP: Pose = { ...REST, bob: 1, lean: -1, head: [0, 1], flare: [2, 0], vein: 0.4, right: { sa: 1.45, ea: 0.35, ha: 0.3, hand: 'claw' } };
const HIGH: Pose = {
  bob: -1, lean: -1, eyes: 'bright', wisp: 2, pinched: true, vein: 0.6, flare: [1, 1],
  right: { sa: -1.15, ea: 0.55, ha: -0.25, hand: 'pinch' },
  left: { sa: 1.95, ea: -0.25, ha: -0.3, hand: 'claw' },
};
/** The Deal's windup (0.8 s at 12 fps): a quick dip, the card whipped up in two frames past its mark, then held. */
const cast: Pose[] = [
  mix(REST, DIP, 0.7),
  { ...DIP, bob: 2, wisp: 0.5 },
  fold(mix(DIP, HIGH, snap(0.55)), 0.55),
  fold(mix(DIP, HIGH, back(0.85)), 0.2),
  { ...HIGH, bob: -3, wisp: 2.5 },
  { ...HIGH, bob: -2, wisp: 3, right: { ...HIGH.right, ha: -0.15 } },
  { ...HIGH, wisp: 3.5 },
  { ...HIGH, wisp: 4, glint: true },
  { ...HIGH, wisp: 4.5, glint: true, right: { ...HIGH.right, ha: -0.15 } },
  { ...HIGH, wisp: 5 },
];

const WHIP: Pose = { bob: 0, lean: 2, eyes: 'bright', wisp: 5, flare: [7, 0], vein: 0.8, right: { sa: 0.45, ea: 0.35, ha: 0, hand: 'open' }, left: { sa: 2.2, ea: -0.2, ha: -0.2, hand: 'open' } };
const REACHED: Pose = { ...WHIP, lean: 3, eyes: 'steady', wisp: 5.5, flare: [10, 0], vein: 0.6, right: { sa: 0.7, ea: 0.35, ha: 0.1, hand: 'open' } };
const THROWN = mix(REACHED, REST, 0.3);
/** The throw (8 frames at 20 fps): a 1-frame cock back, the whip in two, past its reach, back, the recoil. */
const COCK: Pose = { ...HIGH, lean: -2, bob: -2, wisp: 4.5, right: { ...HIGH.right, sa: -1.45, ea: 0.75 }, glint: false };
const attack: Pose[] = [
  COCK,
  { ...fold(mix(COCK, WHIP, 0.55), 0.55, 0.6), wisp: 5 },
  WHIP,
  { ...mix(WHIP, REACHED, back(0.75)), wisp: 5.5 },
  { ...REACHED, lean: 4, wisp: 6 },
  { ...REACHED, wisp: 6.5 },
  { ...mix(REACHED, REST, 0.15), wisp: 7 },
  { ...THROWN, wisp: 7.5 },
];
/** The recovery: from the throw's last frame to the idle's first, snapping most of the way early. */
const settle: Pose[] = Array.from({ length: 6 }, (_, k) => ({ ...mix(THROWN, REST, snap((k + 1) / 6)), wisp: (k + 1) * 0.5 }));

// ── Hellfire: both arms rise (the summon), the channelling loop while the beams erupt, the arms lowered ──
const SUMMON: Pose = {
  bob: -2, lean: -1, head: [0, -1], tilt: -0.06, eyes: 'blaze', wisp: 0, lift: 3, flare: [4, 4], vein: 1,
  right: { sa: -1.0, ea: -0.35, ha: -0.1, hand: 'splay' },
  left: { sa: 4.14, ea: 0.35, ha: 0.1, hand: 'splay' },
};
/** Halfway up: elbows out and high, forearms upright (the arms are too long to pass level inside the frame). */
const MIDUP: Pose = { ...SUMMON, bob: -1, eyes: 'bright', lift: 1.5, vein: 0.75, right: { sa: 0.1, ea: -1.6, ha: -0.1, hand: 'open' }, left: { sa: 3.04, ea: 1.6, ha: 0.1, hand: 'open' } };
/** a → MIDUP → b over the frames (eased into the middle, out of it). */
function viaMid(a: Pose, b: Pose, t: number): Pose {
  if (t < 0.5) return mix(a, MIDUP, smooth(t * 2));
  // Out of the middle the elbows open late (eased in), so the forearms stay up while the upper arms swing.
  const u = (t - 0.5) * 2;
  const m = mix(MIDUP, b, out(u));
  const k = u * u;
  return { ...m, right: { ...m.right, ea: lerp(MIDUP.right.ea, b.right.ea, k) }, left: { ...m.left, ea: lerp(MIDUP.left.ea, b.left.ea, k) } };
}
const summon: Pose[] = Array.from({ length: 6 }, (_, k) => ({ ...viaMid(REST, SUMMON, out((k + 1) / 6)), wisp: k * 0.5 }));
function channel(f: number): Pose {
  const th = (2 * PI * f) / 8;
  return {
    ...SUMMON,
    bob: f % 4 < 2 ? -2 : -3,
    lift: 3 + Math.round(1 + Math.sin(th)),
    flare: [4 + Math.sin(th) * 1.5, 4 + Math.cos(th) * 1.5],
    right: { ...SUMMON.right, sa: -1.0 + Math.sin(th) * 0.05, ea: -0.35 + Math.sin(th * 2) * 0.08 },
    left: { ...SUMMON.left, sa: 4.14 - Math.sin(th + 1) * 0.05, ea: 0.35 - Math.sin(th * 2 + 1) * 0.08 },
    wisp: f / 2,
  };
}
const lower: Pose[] = Array.from({ length: 6 }, (_, k) => ({ ...viaMid(channel(0), REST, (k + 1) / 6), wisp: (k + 1) * 0.5 }));

// ── the roar (phase change, 0.6 s): a crouch, the burst outward, a shudder ──
const CROUCH: Pose = {
  ...REST, bob: 2, lean: -2, head: [0, 2], tilt: 0.1, eyes: 'bright', flare: [0, 0], vein: 0.7,
  right: { sa: 1.9, ea: -0.9, ha: -0.3, hand: 'claw' },
  left: { sa: 1.24, ea: 0.9, ha: 0.3, hand: 'claw' },
};
const ROAR: Pose = {
  bob: -2, lean: -1, head: [0, -2], tilt: -0.08, eyes: 'blaze', wisp: 0, lift: 4, flare: [5, 5], vein: 1,
  right: { sa: -0.4, ea: -0.45, ha: -0.15, hand: 'splay' },
  left: { sa: 3.54, ea: 0.45, ha: 0.15, hand: 'splay' },
};
const roar: Pose[] = [CROUCH, mix(MIDUP, ROAR, 0.35), { ...ROAR, wisp: 1 }, { ...ROAR, lean: -2, wisp: 1.5 }, { ...ROAR, lean: 0, wisp: 2 }, { ...ROAR, lean: -2, lift: 3, wisp: 2.5 }, { ...ROAR, lean: 0, lift: 3, wisp: 3 }, { ...ROAR, lift: 2, wisp: 3.5 }];

// ── The Last Hand: reaching through the revealed card, the talons flexing ──
function reach(f: number): Pose {
  const th = (2 * PI * f) / 8;
  return {
    bob: 0, lean: 4 + Math.round(Math.sin(th)), head: [1, 1], eyes: 'bright', wisp: f / 2, flare: [5 + Math.sin(th) * 2, 0], vein: 0.7,
    right: { sa: 0.55 + Math.sin(th) * 0.06, ea: 0.25 + Math.cos(th) * 0.08, ha: 0.05 + Math.sin(th) * 0.12, hand: 'splay' },
    left: { sa: 2.0, ea: -0.2, ha: -0.2, hand: 'claw' },
  };
}

// ── hurt and death ──
const HURT: Pose = {
  bob: 0, lean: -5, head: [-1, 0], tilt: -0.28, eyes: 'narrow', wisp: 1, flare: [0, 3], vein: 0.2,
  right: { sa: 0.9, ea: 0.6, ha: 0.4, hand: 'open' },
  left: { sa: 2.3, ea: -0.4, ha: -0.4, hand: 'open' },
};
const hurt: Pose[] = [mix(REST, HURT, 0.6), HURT, { ...HURT, lean: -4, wisp: 1.5 }];
const dying = (f: number): Pose => ({
  ...HURT, vein: 1, eyes: (['bright', 'steady', 'dim', 'none'] as const)[f]!, cracks: f < 3, wisp: f, part: (['whole', 'shards', 'upper', 'crown'] as const)[f]!,
});
const death: Pose[] = [dying(0), { ...dying(0), lean: -7, bob: 1 }, { ...dying(0), lean: -4 }, dying(1), { ...dying(1), bob: 1 }, dying(2), { ...dying(2), bob: 2 }, dying(3)];

// ── the stalk: the swoop (4 frames, looping) and the blink (5 out, 5 in) ──
/** Leaning hard into the dash, the head low and forward, the arms swept back, rags and flames streaming behind. */
function swoopPose(f: number): Pose {
  const th = (2 * PI * f) / 4;
  return {
    bob: -1 + (f % 2), lean: 10, head: [2, 2], tilt: 0.2, eyes: 'bright', wisp: f * 0.75, lift: 4 + Math.round(Math.sin(th)), vein: 0.6,
    flare: [10 + Math.sin(th) * 1.5, 0],
    right: { sa: 2.25 + Math.sin(th) * 0.05, ea: 0.45 + Math.sin(th + 1) * 0.08, ha: 0.25, hand: 'claw' },
    left: { sa: 2.6 - Math.sin(th + 0.5) * 0.04, ea: 0.3, ha: 0.2, hand: 'claw' },
  };
}
/** Arms folding in across the chest as he draws into himself. */
const FOLD: Pose = {
  ...REST, bob: -2, lean: -1, head: [0, 1], tilt: 0.12, eyes: 'narrow', flare: [0, 0], lift: 2, vein: 0.7,
  right: { sa: 1.75, ea: 1.35, ha: 0.3, hand: 'claw' },
  left: { sa: 1.4, ea: -1.35, ha: -0.3, hand: 'claw' },
};
const blinkOut: Pose[] = [
  mix(REST, FOLD, 0.6),
  { ...FOLD, squeeze: 0.72, wisp: 1 },
  { ...FOLD, bob: -4, squeeze: 0.42, ghost: 0.35, wisp: 2 },
  { ...FOLD, bob: -6, squeeze: 0.2, ghost: 0.65, wisp: 3 },
  { ...FOLD, bob: -8, squeeze: 0.07, ghost: 0.85, wisp: 4 },
];
/** Out of the sliver and straight into the idle's first pose. */
const blinkIn: Pose[] = [blinkOut[4]!, blinkOut[3]!, blinkOut[2]!, { ...mix(FOLD, REST, 0.45), squeeze: 0.8, wisp: 2 }, { ...mix(FOLD, REST, back(0.8)), wisp: 1 }];

// ── the unveil (the start of The Last Hand, after the roar): arms flung wide, the hood burns away from its peak ──
const unveil: Pose[] = [1, 0.88, 0.74, 0.6, 0.46, 0.32, 0.18, 0.05, 0, 0].map((k, f) => ({
  // The arms come down the way Hellfire lowers them (elbows high, through MIDUP), so the talons stay in the frame.
  ...(f < 8 ? { ...ROAR, lift: 2, lean: f % 2 ? -2 : -1, tilt: -0.08 - Math.min(f, 5) * 0.012 } : viaMid(ROAR, REST, f === 8 ? 0.5 : 0.8)),
  wisp: 4 + f * 0.5,
  vein: f >= 5 && f < 8 ? 1 : 0.8,
  hood: k,
}));

const hooded = (poses: Pose[]): Pose[] => poses.map((p) => ({ ...p, hood: 1 }));
const idles = Array.from({ length: IDLE_N }, (_, f) => idle(f));
const channels = Array.from({ length: 8 }, (_, f) => channel(f));
const swoops = Array.from({ length: 4 }, (_, f) => swoopPose(f));

/**
 * The hooded clips carry the plain names (the framework plays `idle` in the intro and `roar` at each phase change;
 * phases 1 and 2 are hooded); phase 3's bare clips are `<name>Bare` (the brain picks them), plus `reach`, `unveil`
 * and `death`, which only come bare.
 */
const clips: Record<string, Pose[]> = {
  idle: hooded(idles),
  cast: hooded(cast),
  attack: hooded(attack),
  settle: hooded(settle),
  summon: hooded(summon),
  channel: hooded(channels),
  lower: hooded(lower),
  hurt: hooded(hurt),
  roar: hooded(roar),
  swoop: hooded(swoops),
  blinkOut: hooded(blinkOut),
  blinkIn: hooded(blinkIn),
  unveil,
  idleBare: idles,
  castBare: cast,
  attackBare: attack,
  settleBare: settle,
  summonBare: summon,
  channelBare: channels,
  lowerBare: lower,
  swoopBare: swoops,
  blinkOutBare: blinkOut,
  blinkInBare: blinkIn,
  reach: Array.from({ length: 8 }, (_, f) => reach(f)),
  death,
};

const sheet: GridSheet = {
  id: 'void-god',
  palette: GOD_PALETTE,
  frameW: W,
  frameH: H,
  clips: Object.fromEntries(Object.entries(clips).map(([k, poses]) => [k, poses.map((p) => encode(paintPose(p)))])),
};

export default sheet;
