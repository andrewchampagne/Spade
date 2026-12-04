/**
 * Nil's controller (ported from the demo; DESIGN_BIBLE §3.1, the `platformer-feel` skill). Feel constants and
 * core logic unchanged; they live in `FEEL` (src/sim/tuning.ts). The same code runs in the game and in the
 * headless validator, so a feel change can change every level's reachability. Pure.
 */
import { FEEL, TICK_HZ } from '../tuning.ts';
import { moveX, moveY, onGround, overlapsSolid, SUB, type Body } from './collide.ts';
import { T, type TileMap } from './tilemap.ts';

export { FEEL };

export const DT = 1 / TICK_HZ;

export const GRAVITY = (2 * FEEL.jumpHeight) / (FEEL.jumpTime * FEEL.jumpTime);
export const JUMP_V = (2 * FEEL.jumpHeight) / FEEL.jumpTime;
export const DASH_V = FEEL.dashDistance / (FEEL.dashTicks / TICK_HZ);

export interface MoveMods {
  moveSpeed: number;
  accel: number;
  airJumps: number;
  airJumpHeight: number;
  dash: boolean;
  attackSpeed: number;
}

export const BASE_MODS: MoveMods = { moveSpeed: 1, accel: 1, airJumps: 0, airJumpHeight: 0.85, dash: false, attackSpeed: 1 };

export interface PlayerInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  attackPressed: boolean;
  dashPressed: boolean;
  /** level-sim only (the controller ignores these) */
  interactPressed?: boolean;
  abilityQ?: boolean;
  abilityE?: boolean;
  abilityR?: boolean;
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
}

export function createPlayer(xTiles: number, yTiles: number): PlayerState {
  const w = Math.round(FEEL.hitboxW * SUB);
  const h = Math.round(FEEL.hitboxH * SUB);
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
  };
}

/** Hooks the controller calls; the level sim implements them (and the validator stubs them). */
export interface ControllerEnv {
  map: TileMap;
  mods: MoveMods;
  /** Called while a down-slash is active; return true if something pogo-able was struck. */
  pogoProbe?(x0: number, y0: number, x1: number, y1: number): boolean;
  emit?(ev: string): void;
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
  if (inp.jumpPressed) p.buffer = FEEL.bufferTicks;
  else if (p.buffer > 0) p.buffer--;

  const control = p.knock === 0;
  const mx = control ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0;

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

  // ---- dash (Fūjin): horizontal, gravity off, no i-frames, 1 per airtime
  if (control && mods.dash && inp.dashPressed && p.dashCharges > 0 && p.dashCooldown === 0 && p.dashTicks === 0) {
    p.dashDir = mx !== 0 ? (mx > 0 ? 1 : -1) : p.facing;
    p.facing = p.dashDir;
    p.dashTicks = FEEL.dashTicks;
    p.dashCharges--;
    p.dashCooldown = FEEL.dashCooldownTicks + FEEL.dashTicks;
    p.jumping = false;
    emit?.('dash');
  }

  if (p.dashTicks > 0) {
    p.dashTicks--;
    p.vx = p.dashDir * DASH_V;
    p.vy = 0;
    if (p.dashTicks === 0) p.vx = p.dashDir * FEEL.run * mods.moveSpeed;
  } else {
    // ---- horizontal
    const target = mx * FEEL.run * mods.moveSpeed;
    let a: number;
    if (p.grounded) a = mx !== 0 && Math.sign(mx) === Math.sign(p.vx || mx) ? FEEL.accelGround : FEEL.decelGround;
    else a = mx !== 0 ? FEEL.accelAir : FEEL.decelAir;
    if (Math.abs(p.vx) > FEEL.run * mods.moveSpeed && Math.sign(mx) === Math.sign(p.vx)) a = FEEL.decelAir * 0.5; // keep over-speed briefly
    if (p.knock > 0) a = 0;
    p.vx = approach(p.vx, target, a * mods.accel * dt);

    // ---- jumping
    const canGroundJump = p.grounded || p.coyote > 0;
    if (control && p.buffer > 0 && canGroundJump) {
      if (inp.down && p.grounded && standingOnOneWayOnly(map, p)) {
        p.dropThrough = FEEL.dropThroughTicks;
        p.buffer = 0;
      } else {
        p.vy = -JUMP_V;
        p.jumping = true;
        p.grounded = false;
        p.coyote = 0;
        p.buffer = 0;
        emit?.('jump');
      }
    } else if (control && inp.jumpPressed && !canGroundJump && p.airJumps > 0) {
      p.vy = -JUMP_V * Math.sqrt(mods.airJumpHeight);
      p.jumping = true;
      p.airJumps--;
      p.buffer = 0;
      emit?.('airJump');
    }
    if (p.jumping && !inp.jumpHeld && p.vy < 0) {
      p.vy *= FEEL.jumpCut;
      p.jumping = false;
    }
    if (p.vy >= 0) p.jumping = false;

    // ---- gravity (fall ×1.6, apex hang ×0.5 while held)
    let g = GRAVITY;
    if (p.vy > 0) g *= FEEL.fallMult;
    if (Math.abs(p.vy) < FEEL.apexThreshold && inp.jumpHeld && !p.grounded) g *= FEEL.apexMult;
    p.vy = Math.min(FEEL.maxFall, p.vy + g * dt);
    if (overlapsTile(map, p, T.Updraft)) p.vy = Math.max(-FEEL.updraftMax, p.vy - FEEL.updraftAccel * dt);
  }

  // ---- integrate (sub-units)
  const cc = Math.round(FEEL.cornerCorrection * SUB);
  if (moveX(map, p, p.vx * dt * SUB)) p.vx = 0;
  const wasGrounded = p.grounded;
  const hitY = moveY(map, p, p.vy * dt * SUB, p.dropThrough > 0, p.vy < 0 ? cc : 0, mx);
  if (hitY) {
    if (p.vy < 0) {
      p.vy = 0;
      p.jumping = false;
    } else p.vy = 0;
  }
  p.grounded = p.vy >= 0 && onGround(map, p, p.dropThrough > 0);
  if (p.grounded && p.vy > 0) {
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
    // surface under the feet
    const ty = Math.floor((p.y + p.h) / SUB);
    const x0 = Math.floor(p.x / SUB);
    const x1 = Math.floor((p.x + p.w - 1) / SUB);
    let bounce = false;
    for (let tx = x0; tx <= x1; tx++) {
      const t = map.get(tx, ty);
      if (t === T.Crumble) map.triggerCrumble(tx, ty);
      else if (t === T.Bounce) bounce = true;
    }
    if (bounce) {
      p.vy = -FEEL.bounceVy;
      p.grounded = false;
      p.jumping = false;
      p.coyote = 0;
      emit?.('bounce');
    }
  } else {
    if (p.coyote > 0 && !p.jumping) p.coyote--;
    else if (p.jumping) p.coyote = 0;
    p.airTicks++;
  }

  // ---- pogo: a down-slash that strikes something pogo-able bounces Nil and refreshes air moves
  if (p.attackActive > 0 && p.attackDir === 'down' && !p.pogoed && !p.grounded) {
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

function standingOnOneWayOnly(map: TileMap, p: Body): boolean {
  return !overlapsSolid(map, p.x, p.y + 1, p.w, p.h);
}

/** Apply a hit to the player's body: knockback away from `fromX` (tiles) and i-frames. */
export function knockback(p: PlayerState, fromX: number, iframesBonusTicks = 0): void {
  const cx = (p.x + p.w / 2) / SUB;
  const dir = cx >= fromX ? 1 : -1;
  p.vx = dir * FEEL.knockVx;
  p.vy = -FEEL.knockVy;
  p.knock = FEEL.knockTicks;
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
}
