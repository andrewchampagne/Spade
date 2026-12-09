/**
 * The God of Spades (VOID stream): the final boss, the Dealer revealed. Code-painted by `assets/void/gen/god.ts`;
 * this file lists each clip's poses. 128×144 frames, facing right, the hurtbox's foot line at y = 137 on x = 64
 * (72×108 hurtbox); wisps trail up to 6 px below. 16 colours: the void ramp, gold, void-fire, bone, the ember eyes,
 * the telegraph glint.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { encode, GOD_PALETTE, H, paintPose, W, type Arm, type Pose } from '../gen/god.ts';

const PI = Math.PI;
const FAN = [-0.785, -0.464, -0.165, 0.165, 0.464];
const restR: Arm = { el: [6, 16], wr: [8, 30], hand: 'relaxed', ang: PI / 2 - 0.1 };
const holdL: Arm = { el: [-6, 14], wr: [-9, 26], hand: 'fan', ang: -PI / 2 - 0.3 };

const idle = (bob: number, wisp: number): Pose => ({ bob, lean: 0, eyes: 'steady', right: restR, left: holdL, fan: FAN, wisp });

const cast = (f: number): Pose => ({
  bob: -1, lean: -1, eyes: f ? 'bright' : 'steady', fan: FAN, wisp: f + 1,
  right: { el: [10, -14], wr: [7, -30], hand: 'pinch', ang: -PI / 2 + 0.15 },
  left: { el: [-6, 12], wr: [-10, 23], hand: 'fan', ang: -PI / 2 - 0.5 },
  pinched: true, glint: f === 1,
});

const attack = (f: number): Pose => ({
  bob: 0, lean: 2 + f, eyes: 'steady', fan: FAN, wisp: f + 2, flare: [7 + f * 4, 0],
  right: f ? { el: [12, 14], wr: [17, 28], hand: 'open', ang: 1.15 } : { el: [13, 8], wr: [19, 18], hand: 'open', ang: 0.7 },
  left: { el: [-7, 12], wr: [-12, 22], hand: 'fan', ang: -PI / 2 - 0.6 },
});

const hurt: Pose = {
  bob: 0, lean: -5, head: [-1, 0], tilt: -0.28, eyes: 'narrow', fan: [-1.0, -0.75, -0.5, -0.25, 0], wisp: 1, flare: [0, 3],
  right: { el: [9, 9], wr: [15, 18], hand: 'open', ang: 0.15 },
  left: { el: [-7, 13], wr: [-11, 25], hand: 'fan', ang: -PI / 2 - 0.4 },
};

const roar = (f: number): Pose => ({
  bob: -1, lean: -1, head: [0, -2], tilt: -0.08, eyes: f ? 'blaze' : 'bright', wisp: f + 3, lift: f * 2, flare: [4, 4],
  fan: [-0.8, -0.4, 0, 0.4, 0.8],
  right: { el: [12, -6], wr: [20, -16], hand: 'splay', ang: -0.75 },
  left: { el: [-11, -6], wr: [-15, -15], hand: 'fan', ang: -PI / 2 - 0.6 },
});

const reach = (f: number): Pose => ({
  bob: 0, lean: 4 + f, head: [1, 1], eyes: 'bright', fan: FAN, wisp: f, flare: [5 + f * 2, 0],
  right: { el: [9, 4], wr: [12 + f * 2, 7], hand: 'splay', ang: 0.12 },
  left: { el: [-7, 12], wr: [-11, 22], hand: 'fan', ang: -PI / 2 - 0.6 },
});

const death = (f: number): Pose => ({
  ...hurt, eyes: (['bright', 'steady', 'dim', 'none'] as const)[f]!, cracks: f < 3, wisp: f, part: (['whole', 'shards', 'upper', 'hat'] as const)[f]!,
});

const clips: Record<string, Pose[]> = {
  idle: [idle(0, 0), idle(-1, 1), idle(-2, 2), idle(-1, 3)],
  cast: [cast(0), cast(1)],
  attack: [attack(0), attack(1)],
  hurt: [hurt],
  roar: [roar(0), roar(1)],
  reach: [reach(0), reach(1)],
  death: [death(0), death(1), death(2), death(3)],
};

const sheet: GridSheet = {
  id: 'void-god',
  palette: GOD_PALETTE,
  frameW: W,
  frameH: H,
  clips: Object.fromEntries(Object.entries(clips).map(([k, poses]) => [k, poses.map((p) => encode(paintPose(p)))])),
};

export default sheet;
