/**
 * Nil's controller (ported from the demo; DESIGN_BIBLE §3.1, the `platformer-feel` skill). Feel constants and
 * core logic unchanged; they live in `FEEL` (src/sim/tuning.ts). The same code runs in the game and in the
 * headless validator, so a feel change can change every level's reachability. Pure.
 *
 * Extended in P2-T08 (constants unchanged, extended; numbers in `MECHANICS`): vines (`|`, §12.4), ropes
 * (`env.ropes`, `rope.ts`), gusts (`env.windAt`, §12.5) and pushes (`pushPlayer`, the `ctx.push` seam), and the
 * God's gravity flip (`p.grav`, §15.2: every vertical rule mirrors). Bounce, updraft and crumble were the demo's.
 *
 * Extended in P2-T16.2 (the user's ask, numbers in `FEEL`): wall slide and wall jump (Hollow Knight style: hold into
 * a wall while falling to slide; jump to kick off it; one wall can be climbed), and crouch (hold S on the ground: Nil
 * stops, his body shrinks from the head down to duck shots; he stands when S is let go and there is head room).
 *
 * Extended 2026-12-05 (the user's ask, numbers in `MECHANICS`): ladders ('H'): taken with W, climbed fast, their top
 * stood on like a one-way; never caught by falling past one (`tryLadder`, `stepLadder`).
 */
import { FEEL, MECHANICS, TICK_HZ } from '../tuning.ts';
import { moveX, moveY, onGround, overlapsSolid, SUB, type Body } from './collide.ts';
import { catchRope, ropeEnd, ropeEndVelocity, swingRope, type RopeState } from './rope.ts';
import { T, type TileMap } from './tilemap.ts';

export { FEEL };

export const DT = 1 / TICK_HZ;

export const GRAVITY = (2 * FEEL.jumpHeight) / (FEEL.jumpTime * FEEL.jumpTime);
export const JUMP_V = (2 * FEEL.jumpHeight) / FEEL.jumpTime;
export const DASH_V = FEEL.dashDistance / (FEEL.dashTicks / TICK_HZ);
/** Nil's body height standing and crouched (sub-units). */
export const PLAYER_H = Math.round(FEEL.hitboxH * SUB);
export const CROUCH_H = Math.round(FEEL.crouchH * SUB);

export interface MoveMods {
  moveSpeed: number;
  accel: number;
  airJumps: number;
  airJumpHeight: number;
  dash: boolean;
  attackSpeed: number;
}

/** The base kit. The dash is everyone's (the user, 2026-12-05; it was Fūjin's boon). */
export const BASE_MODS: MoveMods = { moveSpeed: 1, accel: 1, airJumps: 0, airJumpHeight: 0.85, dash: true, attackSpeed: 1 };

export interface PlayerInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  attackPressed: boolean;
  dashPressed: boolean;
  /** The attack key is down this tick (a weapon with `autoFire` throws again while it is held). */
  attackHeld?: boolean;
  /** level-sim only (the controller ignores these) */
  interactPressed?: boolean;
  /** W (up) pressed this tick: inside the open exit gate it leaves the level (the user, 2026-12-09). */
  upPressed?: boolean;
  abilityQ?: boolean;
  abilityE?: boolean;
  abilityR?: boolean;
  /** The weapon's special (the Edge's Whirling Blade). */
  special?: boolean;
  /** The special key is down this tick (the Razor Deck's Trump Card charges while it is held). */
  specialHeld?: boolean;
  /** X: unleashes a full void bar (`rage.ts`). */
  unleash?: boolean;
  potion?: number;
  /** cursor in tiles (Zeus targeting) */
  aimX?: number;
  aimY?: number;
}

export const NO_INPUT: PlayerInput = { left: false, right: false, up: false, down: false, jumpPressed: false, jumpHeld: false, attackPressed: false, dashPressed: false };

export type SlashDir = 'side' | 'up' | 'down';

export interface PlayerState extends Body {
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyote: number;
  buffer: number;
  /** rising from a ground/air jump (eligible for the jump cut) */
  jumping: boolean;
  airJumps: number;
  dashCharges: number;
  dashTicks: number;
  dashCooldown: number;
  dashDir: 1 | -1;
  /** A dash's speed override (tiles/s; 0 = the dash's own): Fūjin's thrust lunges through the dash state. */
  dashV: number;
  attackCooldown: number;
  attackActive: number;
  attackDir: SlashDir;
  /** increments per swing so each target is hit once per swing */
  swing: number;
  pogoed: boolean;
  iframes: number;
  knock: number;
  dropThrough: number;
  /** ticks since leaving the ground (for landing events / anim) */
  airTicks: number;
  dead: boolean;
  /** Gravity: 1 down, −1 inverted (the God's Flip, DESIGN_BIBLE §15.2); every vertical rule mirrors. */
  grav: 1 | -1;
  /** Climbing a vine: its column (full-grid tile), else −1. */
  vine: number;
  /** Holding a rope: its index in `env.ropes`, else −1. */
  rope: number;
  /** On a ladder ('H'): its column (full-grid tile), else −1 (the user, 2026-12-05: "more like a ladder"). */
  ladder: number;
  /** Ticks before a vine or rope can be grabbed again. */
  grabLock: number;
  /** A gust's push (tiles/s, signed x), on top of `vx`: ramps while it blows, decays after (§12.5). */
  windVx: number;
  /** `ctx.push`: an extra velocity (tiles/s) for `pushTicks` ticks; Nil keeps control. */
  pushVx: number;
  pushVy: number;
  pushTicks: number;
  /** P2-T16.2: the wall Nil is sliding down (−1 left, 1 right), else 0. */
  wallSlide: -1 | 0 | 1;
  /** The last wall touched in the air, and the wall-coyote ticks left for a wall jump off it. */
  wallDir: -1 | 1;
  wallCoyote: number;
  /** Ticks left of a wall jump's steering lock (away from `wallDir`). */
  wallLock: number;
  /** Crouching: the body is `CROUCH_H` tall, feet where they were. */
  crouch: boolean;
}

export function createPlayer(xTiles: number, yTiles: number): PlayerState {
  const w = Math.round(FEEL.hitboxW * SUB);
  const h = PLAYER_H;
  return {
    x: Math.round(xTiles * SUB - w / 2),
    y: Math.round(yTiles * SUB - h),
    w,
    h,
    remX: 0,
    remY: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    coyote: 0,
    buffer: 0,
    jumping: false,
    airJumps: 0,
    dashCharges: 0,
    dashTicks: 0,
    dashCooldown: 0,
    dashDir: 1,
    dashV: 0,
    attackCooldown: 0,
    attackActive: 0,
    attackDir: 'side',
    swing: 0,
    pogoed: false,
    iframes: 0,
    knock: 0,
    dropThrough: 0,
    airTicks: 0,
    dead: false,
    grav: 1,
    vine: -1,
    ladder: -1,
    rope: -1,
    grabLock: 0,
    windVx: 0,
    pushVx: 0,
    pushVy: 0,
    pushTicks: 0,
    wallSlide: 0,
    wallDir: 1,
    wallCoyote: 0,
    wallLock: 0,
    crouch: false,
  };
}

/** Hooks the controller calls; the level sim implements them (and the validator stubs them). */
export interface ControllerEnv {
  map: TileMap;
  mods: MoveMods;
  /** Called while a down-slash is active; return true if something pogo-able was struck. */
  pogoProbe?(x0: number, y0: number, x1: number, y1: number): boolean;
  emit?(ev: string): void;
  /** Ropes Nil can grab (the level sim's; the validator models ropes as vines instead). */
  ropes?: RopeState[];
  /** The gust acceleration (tiles/s², signed x) at a point right now; 0 = calm (§12.5). */
  windAt?(x: number, y: number): number;
}

export function slashBox(p: PlayerState, out: [number, number, number, number] = [0, 0, 0, 0]): [number, number, number, number] {
  const x0 = p.x / SUB;
  const y0 = p.y / SUB;
  const x1 = (p.x + p.w) / SUB;
  const y1 = (p.y + p.h) / SUB;
  const cx = (x0 + x1) / 2;
  if (p.attackDir === 'up') {
    out[0] = cx - FEEL.slashH / 2;
    out[1] = y0 - FEEL.slashW + 0.2;
    out[2] = cx + FEEL.slashH / 2;
    out[3] = y0 + 0.3;
  } else if (p.attackDir === 'down') {
    out[0] = cx - FEEL.slashH / 2;
    out[1] = y1 - 0.3;
    out[2] = cx + FEEL.slashH / 2;
    out[3] = y1 + FEEL.slashW - 0.2;
  } else {
    const cy = y0 + (y1 - y0) * 0.45;
    out[0] = p.facing > 0 ? cx - 0.1 : cx + 0.1 - FEEL.slashW - 0.35;
    out[2] = out[0] + FEEL.slashW + 0.35;
    out[1] = cy - FEEL.slashH / 2;
    out[3] = cy + FEEL.slashH / 2;
  }
  return out;
}

function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

function overlapsTile(map: TileMap, p: Body, t: T): boolean {
  const x0 = Math.floor(p.x / SUB);
  const x1 = Math.floor((p.x + p.w - 1) / SUB);
  const y0 = Math.floor(p.y / SUB);
  const y1 = Math.floor((p.y + p.h - 1) / SUB);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (map.get(tx, ty) === t) return true;
  return false;
}

/** Spikes / liquid touching the body (spikes use their lenient half-tile box). */
export function touchesHazard(map: TileMap, p: Body): boolean {
  const bx0 = p.x / SUB;
  const by0 = p.y / SUB;
  const bx1 = (p.x + p.w) / SUB;
  const by1 = (p.y + p.h) / SUB;
  const x0 = Math.floor(bx0);
  const x1 = Math.floor(bx1 - 1e-6);
  const y0 = Math.floor(by0);
  const y1 = Math.floor(by1 - 1e-6);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = map.get(tx, ty);
      if (t === T.Liquid) {
        if (by1 > ty + 0.35) return true;
      } else if (t === T.Spike) {
        const [sx0, sy0, sx1, sy1] = map.spikeBox(tx, ty);
        if (bx0 < sx1 && bx1 > sx0 && by0 < sy1 && by1 > sy0) return true;
      }
    }
  }
  return false;
}

function slashTouchesSpike(map: TileMap, box: [number, number, number, number]): boolean {
  const x0 = Math.floor(box[0]);
  const x1 = Math.floor(box[2] - 1e-6);
  const y0 = Math.floor(box[1]);
  const y1 = Math.floor(box[3] - 1e-6);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (map.get(tx, ty) === T.Spike) return true;
  return false;
}

const _box: [number, number, number, number] = [0, 0, 0, 0];

/** A solid wall within `FEEL.wallReachPx` of the body's side (the held side first): −1 left, 1 right, else 0. */
function wallTouch(map: TileMap, p: PlayerState, mx: number): -1 | 0 | 1 {
  const reach = Math.max(1, Math.round((FEEL.wallReachPx * SUB) / 16));
  const first: -1 | 1 = mx < 0 ? -1 : 1;
  for (const side of [first, -first as -1 | 1]) if (overlapsSolid(map, p.x + side * reach, p.y, p.w, p.h)) return side;
  return 0;
}

/**
 * Crouches (the body shrinks from the head; the feet stay) or stands back up: into the head room, else (airborne)
 * downward from the head. Returns false and stays crouched when there is no room to stand.
 */
function setCrouch(map: TileMap, p: PlayerState, on: boolean): boolean {
  if (p.crouch === on) return true;
  const h = on ? CROUCH_H : PLAYER_H;
  const dh = h - p.h;
  if (!overlapsSolid(map, p.x, p.y - dh, p.w, h)) p.y -= dh;
  else if (!(!p.grounded && !overlapsSolid(map, p.x, p.y, p.w, h))) return false;
  p.h = h;
  p.crouch = on;
  return true;
}

/** One 120 Hz step of player movement + attack state (damage is resolved by the level sim). */
export function stepPlayer(p: PlayerState, inp: PlayerInput, env: ControllerEnv): void {
  if (p.dead) return;
  const { map, mods } = env;
  const emit = env.emit;
  const dt = DT;

  // timers
  if (p.iframes > 0) p.iframes--;
  if (p.knock > 0) p.knock--;
  if (p.dashCooldown > 0) p.dashCooldown--;
  if (p.attackCooldown > 0) p.attackCooldown--;
  if (p.attackActive > 0) p.attackActive--;
  if (p.dropThrough > 0) p.dropThrough--;
  if (p.grabLock > 0) p.grabLock--;
  if (p.pushTicks > 0 && --p.pushTicks === 0) p.pushVx = p.pushVy = 0;
  if (p.wallCoyote > 0) p.wallCoyote--;
  if (p.wallLock > 0) p.wallLock--;
  if (inp.jumpPressed) p.buffer = FEEL.bufferTicks;
  else if (p.buffer > 0) p.buffer--;

  const control = p.knock === 0;
  const mx = control ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0;
  const g = p.grav;
  if (!control && attached(p)) letGo(p, env);

  // ---- attack
  if (control && inp.attackPressed && p.attackCooldown === 0 && p.dashTicks === 0) {
    p.attackDir = inp.up ? 'up' : inp.down && !p.grounded ? 'down' : 'side';
    p.attackCooldown = Math.max(8, Math.round(FEEL.attackTicks / mods.attackSpeed));
    p.attackActive = FEEL.attackActiveTicks;
    p.swing++;
    p.pogoed = false;
    emit?.(`slash:${p.attackDir}`);
  }
  if (mx !== 0 && p.attackActive === 0 && p.dashTicks === 0) p.facing = mx > 0 ? 1 : -1;

  // ---- ladders ('H', the user's ask 2026-12-05): W takes one under Nil; S on a ladder's top climbs down onto it
  if (control && !attached(p)) tryLadder(p, inp, env);

  // ---- crouch (P2-T16.2): hold S on the ground, not mid-swing; stand when let go (if there is head room)
  const wantCrouch = control && inp.down && p.grounded && g > 0 && p.attackCooldown === 0 && p.dashTicks === 0 && !attached(p);
  if (wantCrouch !== p.crouch) setCrouch(map, p, wantCrouch);

  // ---- dash (everyone's since 2026-12-05): horizontal, gravity off, no i-frames, 1 per airtime
  if (control && mods.dash && inp.dashPressed && p.dashCharges > 0 && p.dashCooldown === 0 && p.dashTicks === 0) {
    p.dashDir = mx !== 0 ? (mx > 0 ? 1 : -1) : p.facing;
    p.facing = p.dashDir;
    p.dashTicks = FEEL.dashTicks;
    p.dashV = 0;
    p.dashCharges--;
    p.dashCooldown = FEEL.dashCooldownTicks + FEEL.dashTicks;
    p.jumping = false;
    emit?.('dash');
  }

  // ---- vines, ropes and ladders (P2-T08): while attached, they own the movement this tick
  if (p.dashTicks > 0 && attached(p)) letGo(p, env);
  if (attached(p) && stepAttached(p, inp, env, mx)) return;

  if (p.dashTicks > 0) {
    p.wallSlide = 0;
    p.dashTicks--;
    p.vx = p.dashDir * (p.dashV || DASH_V);
    p.vy = 0;
    if (p.dashTicks === 0) {
      p.vx = p.dashDir * FEEL.run * mods.moveSpeed;
      p.dashV = 0;
    }
  } else {
    // ---- walls (P2-T16.2): touching one in the air arms a wall jump; holding into it while falling slides
    const touch = p.grounded ? 0 : wallTouch(map, p, mx);
    if (touch !== 0) {
      p.wallDir = touch;
      p.wallCoyote = FEEL.wallCoyoteTicks;
    }
    p.wallSlide = control && touch !== 0 && mx === touch && g * p.vy > 0 ? touch : 0;
    if (p.wallSlide !== 0) {
      if (p.attackActive === 0) p.facing = p.wallSlide > 0 ? -1 : 1; // drawn facing away from the wall
      // Forgiving (§1.2 rule 1), as in Hollow Knight: a wall refreshes the air moves.
      p.airJumps = mods.airJumps;
      p.dashCharges = mods.dash ? 1 : 0;
    }

    // ---- horizontal (a wall jump's lock steers away from the wall; crouching stands still)
    const steer = p.wallLock > 0 ? -p.wallDir : p.crouch && wantCrouch ? 0 : mx;
    const target = steer * FEEL.run * mods.moveSpeed * (p.crouch ? FEEL.crouchCrawl : 1);
    let a: number;
    if (p.grounded) a = steer !== 0 && Math.sign(steer) === Math.sign(p.vx || steer) ? FEEL.accelGround : FEEL.decelGround;
    else a = steer !== 0 ? FEEL.accelAir : FEEL.decelAir;
    if (Math.abs(p.vx) > FEEL.run * mods.moveSpeed && Math.sign(steer) === Math.sign(p.vx)) a = FEEL.decelAir * 0.5; // keep over-speed briefly
    if (p.knock > 0) a = 0;
    p.vx = approach(p.vx, target, a * mods.accel * dt);

    // ---- jumping
    const canGroundJump = p.grounded || p.coyote > 0;
    if (control && p.buffer > 0 && canGroundJump) {
      if (inp.down && p.grounded && standingOnOneWayOnly(map, p)) {
        p.dropThrough = FEEL.dropThroughTicks;
        p.buffer = 0;
      } else {
        p.vy = -g * JUMP_V;
        p.jumping = true;
        p.grounded = false;
        p.coyote = 0;
        p.buffer = 0;
        emit?.('jump');
      }
    } else if (control && p.buffer > 0 && !canGroundJump && p.wallCoyote > 0) {
      // P2-T16.2 wall jump: a full jump, kicked away from the wall (beats the double jump while on a wall).
      const away: 1 | -1 = p.wallDir > 0 ? -1 : 1;
      p.vx = away * FEEL.wallJumpVx;
      p.vy = -g * JUMP_V;
      if (p.attackActive === 0) p.facing = away;
      p.jumping = true;
      p.buffer = 0;
      p.wallCoyote = 0;
      p.wallSlide = 0;
      p.wallLock = FEEL.wallJumpLockTicks;
      emit?.('wallJump');
    } else if (control && inp.jumpPressed && !canGroundJump && p.airJumps > 0) {
      p.vy = -g * JUMP_V * Math.sqrt(mods.airJumpHeight);
      p.jumping = true;
      p.airJumps--;
      p.buffer = 0;
      emit?.('airJump');
    }
    if (p.jumping && !inp.jumpHeld && g * p.vy < 0) {
      p.vy *= FEEL.jumpCut;
      p.jumping = false;
    }
    if (g * p.vy >= 0) p.jumping = false;

    // ---- gravity (fall ×1.6, apex hang ×0.5 while held), along `g`
    let gr = GRAVITY;
    if (g * p.vy > 0) gr *= FEEL.fallMult;
    if (Math.abs(p.vy) < FEEL.apexThreshold && inp.jumpHeld && !p.grounded) gr *= FEEL.apexMult;
    p.vy = g * Math.min(p.wallSlide !== 0 ? FEEL.wallSlideMax : FEEL.maxFall, g * p.vy + gr * dt);
    if (overlapsTile(map, p, T.Updraft)) p.vy = Math.max(-FEEL.updraftMax, p.vy - FEEL.updraftAccel * dt);
  }

  // ---- gusts (§12.5): a push on top of vx that ramps while the zone blows and decays after
  const wind = env.windAt ? env.windAt((p.x + p.w / 2) / SUB, (p.y + p.h / 2) / SUB) : 0;
  if (wind !== 0) p.windVx = Math.max(-MECHANICS.gustMax, Math.min(MECHANICS.gustMax, p.windVx + wind * dt));
  else if (p.windVx !== 0) p.windVx = approach(p.windVx, 0, MECHANICS.gustDecay * dt);

  // ---- integrate (sub-units)
  const cc = Math.round(FEEL.cornerCorrection * SUB);
  if (moveX(map, p, (p.vx + p.windVx + p.pushVx) * dt * SUB)) p.vx = p.windVx = 0;
  const wasGrounded = p.grounded;
  const hitY = moveY(map, p, (p.vy + p.pushVy) * dt * SUB, p.dropThrough > 0, g * p.vy < 0 ? cc : 0, mx, g);
  if (hitY) {
    if (g * p.vy < 0) {
      p.vy = 0;
      p.jumping = false;
    } else p.vy = 0;
  }
  p.grounded = g * p.vy >= 0 && onGround(map, p, p.dropThrough > 0, g);
  if (p.grounded && g * p.vy > 0) {
    p.vy = 0;
    p.remY = 0;
  }

  // ---- ground contact effects
  if (p.grounded) {
    p.coyote = FEEL.coyoteTicks;
    p.airJumps = mods.airJumps;
    p.dashCharges = mods.dash ? 1 : 0;
    if (!wasGrounded && p.airTicks > FEEL.landAirTicks) emit?.('land');
    p.airTicks = 0;
    // surface under the feet (over the head when gravity is inverted)
    const ty = g > 0 ? Math.floor((p.y + p.h) / SUB) : Math.floor(p.y / SUB) - 1;
    const x0 = Math.floor(p.x / SUB);
    const x1 = Math.floor((p.x + p.w - 1) / SUB);
    let bounce = false;
    for (let tx = x0; tx <= x1; tx++) {
      const t = map.get(tx, ty);
      if (t === T.Crumble) map.triggerCrumble(tx, ty);
      else if (t === T.Bounce) bounce = true;
    }
    if (bounce) {
      p.vy = -g * FEEL.bounceVy;
      p.grounded = false;
      p.jumping = false;
      p.coyote = 0;
      emit?.('bounce');
    }
  } else {
    if (p.coyote > 0 && !p.jumping) p.coyote--;
    else if (p.jumping) p.coyote = 0;
    p.airTicks++;
    tryGrab(p, inp, env);
  }

  // ---- pogo: a down-slash that strikes something pogo-able bounces Nil and refreshes air moves
  if (p.attackActive > 0 && p.attackDir === 'down' && !p.pogoed && !p.grounded && g > 0 && !attached(p)) {
    const box = slashBox(p, _box);
    const struck = (env.pogoProbe?.(box[0], box[1], box[2], box[3]) ?? false) || slashTouchesSpike(map, box);
    if (struck) {
      p.pogoed = true;
      p.vy = Math.min(p.vy, -FEEL.pogoVy);
      p.jumping = false;
      p.airJumps = mods.airJumps;
      p.dashCharges = mods.dash ? 1 : 0;
      emit?.('pogo');
    }
  }
}

function standingOnOneWayOnly(map: TileMap, p: PlayerState): boolean {
  return !overlapsSolid(map, p.x, p.y + p.grav, p.w, p.h);
}

// ---- vines and ropes (DESIGN_BIBLE §12.4, P2-T08)

/** The vine column under Nil's centre, or −1. */
function vineAt(map: TileMap, p: Body): number {
  const tx = Math.floor((p.x + p.w / 2) / SUB);
  const ty = Math.floor((p.y + p.h / 2) / SUB);
  return map.get(tx, ty) === T.Vine ? tx : -1;
}

/** Holding a vine, a rope or a ladder. */
export function attached(p: PlayerState): boolean {
  return p.vine >= 0 || p.rope >= 0 || p.ladder >= 0;
}

/** The lowest row of Nil's body that is a ladder cell in column `col`, or −1. */
function ladderRow(map: TileMap, p: Body, col: number): number {
  for (let ty = Math.floor((p.y + p.h - 1) / SUB); ty >= Math.floor(p.y / SUB); ty--) if (map.get(col, ty) === T.Ladder) return ty;
  return -1;
}

/** A ladder's top cell is right under Nil's feet in column `col` (he stands on it: it is a one-way). */
function ladderTopUnder(map: TileMap, p: Body, col: number): boolean {
  const feet = p.y + p.h;
  if (feet % SUB !== 0) return false;
  const ty = feet / SUB;
  return map.get(col, ty) === T.Ladder && map.get(col, ty - 1) !== T.Ladder;
}

/**
 * Ladders ('H', the user's ask 2026-12-05: the chains were "too slow … more like a ladder"): never caught by
 * falling past one. W takes the ladder under Nil's centre (standing, jumping or falling); S while standing on a
 * ladder's top climbs down onto it. Not mid-swing, dashing, knocked back, crouched or flipped.
 */
function tryLadder(p: PlayerState, inp: PlayerInput, env: ControllerEnv): void {
  if (p.grabLock > 0 || p.dashTicks > 0 || p.knock > 0 || p.dead || p.grav < 0 || p.attackActive > 0 || p.crouch) return;
  if (inp.up === inp.down) return;
  const { map } = env;
  const col = Math.floor((p.x + p.w / 2) / SUB);
  if (inp.up ? ladderRow(map, p, col) < 0 : !(p.grounded && ladderTopUnder(map, p, col))) return;
  const x = Math.round((col + 0.5) * SUB - p.w / 2);
  if (overlapsSolid(map, x, p.y, p.w, p.h)) return;
  p.x = x;
  p.ladder = col;
  attachCommon(p, env.mods);
  env.emit?.('ladder');
}

/**
 * One tick on a ladder: W climbs `ladderUp`, S `ladderDown`; climbing past the top steps Nil onto it (its top is a
 * one-way, level with a ledge beside it); climbing down onto a floor stands him there, off its foot he drops. Space
 * jumps off (a full jump, sideways toward the input, else straight up); S + Space lets go.
 */
function stepLadder(p: PlayerState, inp: PlayerInput, env: ControllerEnv, mx: number): boolean {
  const { map } = env;
  const col = p.ladder;
  if (inp.jumpPressed) {
    letGo(p, env);
    p.buffer = 0;
    if (inp.down) {
      p.vx = p.vy = 0;
      p.dropThrough = FEEL.dropThroughTicks; // off a ladder's top too
    } else {
      p.vx = mx * MECHANICS.ladderJumpVx;
      p.vy = -JUMP_V;
      p.jumping = true;
      env.emit?.('jump');
    }
    return false;
  }
  const dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  p.vx = 0;
  p.vy = 0;
  if (dy < 0) {
    const row = ladderRow(map, p, col);
    let top = row < 0 ? Math.floor((p.y + p.h - 1) / SUB) : row;
    while (map.get(col, top - 1) === T.Ladder) top--;
    const step = MECHANICS.ladderUp * DT * SUB;
    if (p.y + p.h - step > top * SUB) {
      p.vy = -MECHANICS.ladderUp;
      moveY(map, p, -step, true);
      return true;
    }
    // The top: step off onto it (blocked overhead: hold on).
    const y = top * SUB - p.h;
    if (overlapsSolid(map, p.x, y, p.w, p.h)) return true;
    p.y = y;
    p.remY = 0;
    letGo(p, env);
    p.grabLock = 0;
    p.grounded = true;
    p.coyote = FEEL.coyoteTicks;
    return false;
  }
  if (dy > 0) {
    p.vy = MECHANICS.ladderDown;
    const blocked = moveY(map, p, MECHANICS.ladderDown * DT * SUB, ladderTopUnder(map, p, col));
    if (blocked) {
      // A floor (or a one-way) at its foot: stand.
      p.vy = 0;
      p.remY = 0;
      letGo(p, env);
      p.grabLock = 0;
      p.grounded = true;
      return false;
    }
    // Off its foot in mid-air: drop (keeping the climb's speed).
    if (ladderRow(map, p, col) < 0) {
      letGo(p, env);
      return false;
    }
  }
  return true;
}

function attachCommon(p: PlayerState, mods: MoveMods): void {
  p.vx = p.vy = 0;
  p.remX = p.remY = 0;
  p.windVx = 0;
  p.jumping = false;
  p.grounded = false;
  p.coyote = 0;
  p.buffer = 0;
  p.wallSlide = 0;
  p.wallLock = 0;
  // Forgiving (§1.2 rule 1): catching a vine or rope refreshes the air moves, like a pogo.
  p.airJumps = mods.airJumps;
  p.dashCharges = mods.dash ? 1 : 0;
}

/** Airborne, not holding S, not just let go: catch a vine under the centre, else a rope's end. */
function tryGrab(p: PlayerState, inp: PlayerInput, env: ControllerEnv): void {
  if (p.grounded || inp.down || p.grabLock > 0 || p.dashTicks > 0 || p.knock > 0 || p.dead || p.grav < 0) return;
  const col = vineAt(env.map, p);
  if (col >= 0) {
    const x = Math.round((col + 0.5) * SUB - p.w / 2);
    if (!overlapsSolid(env.map, x, p.y, p.w, p.h)) {
      p.x = x;
      p.vine = col;
      attachCommon(p, env.mods);
      env.emit?.('vine');
      return;
    }
  }
  const ropes = env.ropes;
  if (!ropes) return;
  const bx0 = p.x / SUB;
  const by0 = p.y / SUB;
  const bx1 = (p.x + p.w) / SUB;
  const by1 = (p.y + p.h) / SUB;
  const hw = MECHANICS.ropeGrabW / 2;
  const hh = MECHANICS.ropeGrabH / 2;
  for (let i = 0; i < ropes.length; i++) {
    const r = ropes[i]!;
    if (r.held) continue;
    const [ex, ey] = ropeEnd(r);
    if (bx0 < ex + hw && bx1 > ex - hw && by0 < ey + hh && by1 > ey - hh) {
      const vx = p.vx + p.windVx;
      const vy = p.vy;
      if (!placeOnRope(p, r, env.map)) continue;
      p.rope = i;
      attachCommon(p, env.mods);
      catchRope(r, vx, vy, GRAVITY);
      env.emit?.('rope');
      return;
    }
  }
}

/** Hangs Nil's hands on the rope's end; false (and he stays put) if that spot is inside terrain. */
function placeOnRope(p: PlayerState, r: RopeState, map: TileMap): boolean {
  const [ex, ey] = ropeEnd(r);
  const x = Math.round(ex * SUB - p.w / 2);
  const y = Math.round((ey - MECHANICS.ropeHands) * SUB);
  if (overlapsSolid(map, x, y, p.w, p.h)) return false;
  p.x = x;
  p.y = y;
  return true;
}

/** Leaves the vine, rope or ladder (keeps the current velocity). */
function letGo(p: PlayerState, env: ControllerEnv): void {
  if (p.rope >= 0) {
    const r = env.ropes?.[p.rope];
    if (r) r.held = false;
  }
  p.vine = p.rope = p.ladder = -1;
  p.grabLock = MECHANICS.regrabTicks;
}

/** One attached tick (climb or swing). Returns true while still attached (movement is done for the tick). */
function stepAttached(p: PlayerState, inp: PlayerInput, env: ControllerEnv, mx: number): boolean {
  const { map } = env;
  if (p.ladder >= 0) return stepLadder(p, inp, env, mx);
  if (p.vine >= 0) {
    if (inp.jumpPressed) {
      letGo(p, env);
      p.buffer = 0;
      if (inp.down) {
        p.vx = p.vy = 0; // S + Space lets go
      } else {
        // §12.4: a full jump + 6 tiles/s sideways (toward the input, else the facing).
        const dir = mx !== 0 ? mx : p.facing;
        p.vx = dir * MECHANICS.vineJumpVx;
        p.vy = -JUMP_V;
        p.jumping = true;
        env.emit?.('jump');
      }
      return false;
    }
    const dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    p.vx = 0;
    p.vy = dy * MECHANICS.climbSpeed;
    if (dy !== 0) {
      const y0 = p.y;
      const r0 = p.remY;
      moveY(map, p, p.vy * DT * SUB, true);
      if (vineAt(map, p) !== p.vine) {
        // The vine ends here: hold on at its tip (W) or its foot (S).
        p.y = y0;
        p.remY = r0;
        p.vy = 0;
      }
      if (dy > 0 && onGround(map, p)) {
        // Climbed down onto the floor: stand.
        letGo(p, env);
        p.grabLock = 0;
        p.grounded = true;
        return false;
      }
    }
    return true;
  }
  const r = env.ropes?.[p.rope];
  if (!r) {
    p.rope = -1;
    return false;
  }
  if (inp.jumpPressed) {
    const [vx, vy] = ropeEndVelocity(r);
    letGo(p, env);
    p.buffer = 0;
    p.vx = vx;
    p.vy = vy;
    if (!inp.down) {
      // §12.4: the swing's velocity + 80% of a jump (S + Space just lets go).
      p.vy -= MECHANICS.ropeJump * JUMP_V;
      p.jumping = true;
      env.emit?.('jump');
    }
    return false;
  }
  const t0 = r.theta;
  const w0 = r.omega;
  swingRope(r, mx, GRAVITY, DT);
  if (!placeOnRope(p, r, map)) {
    // Swung into terrain: stop against it.
    r.theta = t0;
    r.omega = -w0 * 0.25;
  }
  const [vx, vy] = ropeEndVelocity(r);
  p.vx = vx;
  p.vy = vy;
  p.remX = p.remY = 0;
  return true;
}

/** `ctx.push` (BIOME_KIT §4): adds (vx, vy) tiles/s on top of Nil's own motion for `ticks`; he keeps control. */
export function pushPlayer(p: PlayerState, vx: number, vy: number, ticks: number): void {
  p.pushVx = vx;
  p.pushVy = vy;
  p.pushTicks = Math.max(0, Math.round(ticks));
}

/** The God's Flip (§15.2): gravity inverts (or restores); Nil lets go of anything he holds. */
export function setGravity(p: PlayerState, env: ControllerEnv | null, inverted: boolean): void {
  const g: 1 | -1 = inverted ? -1 : 1;
  if (p.grav === g) return;
  if (env && attached(p)) letGo(p, env);
  p.vine = p.rope = p.ladder = -1;
  p.grav = g;
  p.grounded = false;
  p.jumping = false;
  p.coyote = 0;
}

/** Apply a hit to the player's body: knockback away from `fromX` (tiles) and i-frames. */
export function knockback(p: PlayerState, fromX: number, iframesBonusTicks = 0): void {
  const cx = (p.x + p.w / 2) / SUB;
  const dir = cx >= fromX ? 1 : -1;
  p.vx = dir * FEEL.knockVx;
  p.vy = -p.grav * FEEL.knockVy;
  p.knock = FEEL.knockTicks;
  p.wallSlide = 0;
  p.wallLock = 0;
  p.iframes = FEEL.iframesTicks + iframesBonusTicks;
  p.jumping = false;
  p.dashTicks = 0;
  p.grounded = false;
}

export function playerCenter(p: Body): [number, number] {
  return [(p.x + p.w / 2) / SUB, (p.y + p.h / 2) / SUB];
}

export function teleport(p: PlayerState, xTilesCenter: number, yTilesFeet: number): void {
  p.x = Math.round(xTilesCenter * SUB - p.w / 2);
  p.y = Math.round(yTilesFeet * SUB - p.h);
  p.remX = p.remY = 0;
  p.vx = p.vy = 0;
  p.dashTicks = 0;
  p.knock = 0;
  p.vine = p.rope = p.ladder = -1;
  p.windVx = 0;
}
