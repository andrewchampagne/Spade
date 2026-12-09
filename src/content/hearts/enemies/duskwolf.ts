/**
 * Duskwolf (`duskwolf`, ♥ crawler, M; P3-HE-T03, the user: "mostly beast focused ... they move quick and are large"): a
 * lean teal wolf of the Heartwood, a snow ruff, ember eyes. It prowls its stretch of the forest floor; with Nil in sight
 * within 9 tiles (the hunt, `hunt.ts`) it lopes at him, dropping off ledges to reach a lower Nil, and pounces in its
 * turn (a hunt melee token for the crouch and the leap), so a pair strikes one glint at a time.
 * **The pounce:** with Nil within reach ahead, about level (or up to ≈ 3 tiles higher: it aims at the floor under him),
 * a 60-tick crouch (hackles up, head low, a glint on its fangs on the windup's last frame; a low growl) → a long, low
 * ballistic leap onto **Nil's mark at the release** (≤ 6 tiles, ≈ 14 tiles/s along for a long one), the jaws live in the
 * air (1 heart) → it lands in a skid, its back to Nil (≈ 0.6 s, the punish), then turns to him. A wall cuts the leap
 * short. Its contact is its own (the standing body, `DUSKWOLF.body`); in the air only the jaws hurt. A hit in the crouch
 * spoils the pounce. Answer: read the crouch; jump or dash through the leap; hit the skid. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, faceNil, ledgeAhead, lob, newAwareness, patrol, sense, wallAhead, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { HEARTS } from '../../palettes.ts';
import { canDrop, claim, groundBelow, HUNT, patrolRange, release } from './hunt.ts';

/** Starting values (ticks, tiles, tiles/s; P3-HE-T03). The code owns them from here on; tuning goes in the progress file. */
export const DUSKWOLF = {
  aware: HUNT.awareCrawler,
  patrolRange: 3,
  /** The prowl (patrol) and the lope (closing) speeds. */
  prowl: 2.5,
  run: 7,
  notice: secs(0.2),
  cooldown: HUNT.cooldown,
  windup: secs(0.5),
  /** It crouches with Nil this far ahead or nearer (tiles); it lopes in to this. */
  trigger: 4.5,
  /** Nil's feet within this band of its own (tiles; − is higher) for a pounce: up onto a ledge, a little down. */
  climb: 3.2,
  below: 1.2,
  /**
   * The leap: its length (tiles, from Nil's mark at the release), the lowest apex over the higher end (`climbRise` onto a
   * ledge, so it clears the lip), the speed a long one runs at.
   */
  minLeap: 1.5,
  reach: 6,
  rise: 0.7,
  climbRise: 1.1,
  speed: 14,
  /** The landing skid: slides out over `skid` ticks (at `skidSpeed` × the leap's speed), turns to Nil on `turnAt`. */
  recover: secs(0.6),
  skid: 22,
  skidSpeed: 0.5,
  turnAt: 46,
  /** A hit in the crouch spoils it (cooldown after). */
  interruptCooldown: secs(0.6),
  /** Its standing body (contact, the brain's: px from the feet). */
  body: { x: -13, y: -18, w: 26, h: 18 } satisfies PxBox,
  /** The jaws and forelegs in the leap (px from the feet, facing right). */
  jaws: { x: -2, y: -20, w: 26, h: 18 } satisfies PxBox,
  /** Presentational: the crouch tick of the view's glint frame (its last; the def's fps); lope dust every so many ticks. */
  glintAt: 57,
  dustEvery: 9,
} as const;

const HALF_W = 15 / 16;
const CUE = 'enemy.duskwolf';

export type DuskwolfStage = 'ready' | 'windup' | 'leap' | 'recover';

export interface DuskwolfState {
  mem: Awareness;
  stage: DuskwolfStage;
  t: number;
  cooldown: number;
  homeX: number;
  range: number;
  /** The leap's direction and its speed along (tiles/s; the skid slides out of it). */
  dir: 1 | -1;
  speed: number;
}

const windupOf = (): number => Math.max(DUSKWOLF.windup, ACTORS.minWindup);

/** A presentational effect at the feet: `hearts.duskwolf.<what>`. */
function fx(self: Actor<DuskwolfState>, ctx: ActorContext, what: string, dir: number = self.facing): void {
  ctx.emit({ kind: 'vfx', id: `hearts.duskwolf.${what}`, x: self.x, y: self.y, dir });
}

function enter(s: DuskwolfState, stage: DuskwolfStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Can it slide on one more step (no wall, no ledge end within the step)? */
function clear(self: Actor<DuskwolfState>, ctx: ActorContext, dir: 1 | -1, step: number): boolean {
  return !wallAhead(self, ctx, HALF_W + step, dir) && (!self.onGround || !ledgeAhead(self, ctx, HALF_W + step, dir));
}

/** Is Nil's feet height in the pounce band (level, or up to `climb` higher)? */
const inBand = (self: Actor<DuskwolfState>, y: number): boolean => y - self.y >= -DUSKWOLF.climb && y - self.y <= DUSKWOLF.below;

/** The release: a ballistic leap onto Nil's mark (the floor under him), capped at `reach`. */
function leap(self: Actor<DuskwolfState>, ctx: ActorContext): void {
  const s = self.state;
  s.dir = self.facing;
  const d = Math.min(DUSKWOLF.reach, Math.max(DUSKWOLF.minLeap, dxToNil(self, ctx) * s.dir));
  const tx = self.x + s.dir * d;
  const g = groundBelow(ctx, tx, Math.min(ctx.player.y, self.y), 5);
  const ty = g !== null && inBand(self, g) ? g : self.y;
  const g0 = ACTORS.gravity * self.gravity;
  // Long leaps run at `speed`, short ones stay low (`rise`); both clear the higher end.
  const flat = (g0 / 8) * (d / DUSKWOLF.speed) ** 2;
  const arc = lob(self.x, self.y, tx, ty, g0, ty < self.y - 0.25 ? DUSKWOLF.climbRise : Math.max(DUSKWOLF.rise, flat));
  s.speed = clear(self, ctx, s.dir, Math.abs(arc.vx) / TICK_HZ) ? Math.abs(arc.vx) : 0;
  self.vx = s.dir * s.speed;
  self.vy = arc.vy;
  enter(s, 'leap');
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 0.5 });
  fx(self, ctx, 'pounce', s.dir);
}

export const DUSKWOLF_BRAIN: EnemyBrain<DuskwolfState> = {
  init(self) {
    return { mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x, range: patrolRange(self, DUSKWOLF.patrolRange), dir: self.facing, speed: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, DUSKWOLF.aware, 0.7);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, DUSKWOLF.notice);
    s.t++;
    switch (s.stage) {
      case 'windup': {
        self.vx = 0;
        const len = windupOf();
        if (s.t < len * 0.6) faceNil(self, ctx);
        ctx.attackBox(self, DUSKWOLF.body, 1);
        self.anim = 'windup';
        if (s.t === DUSKWOLF.glintAt) fx(self, ctx, 'glint');
        if (s.t >= len) {
          leap(self, ctx);
          self.anim = 'attack';
        }
        return;
      }
      case 'leap': {
        // In the air: a wall cuts the leap short (it drops where it hit); a lip it brushes it scrambles over. The jaws
        // are live until it lands.
        if (s.speed > 0 && wallAhead(self, ctx, HALF_W + s.speed / TICK_HZ, s.dir)) s.speed = 0;
        self.vx = s.dir * s.speed;
        self.anim = 'attack';
        if ((s.t > 4 && self.onGround) || s.t > secs(2)) {
          self.vx = 0;
          enter(s, 'recover');
          ctx.emit({ kind: 'cue', id: `${CUE}.land`, x: self.x, y: self.y - 0.3 });
          fx(self, ctx, 'land', s.dir);
          self.anim = 'recover';
          return;
        }
        ctx.attackBox(self, DUSKWOLF.jaws, 1);
        return;
      }
      case 'recover': {
        // The skid out of the landing (its back to Nil if it overshot), then it turns to face him: the punish.
        if (s.t <= DUSKWOLF.skid) {
          const v = Math.min(s.speed, DUSKWOLF.speed) * DUSKWOLF.skidSpeed * (1 - s.t / DUSKWOLF.skid) ** 2;
          self.vx = clear(self, ctx, s.dir, v / TICK_HZ) ? s.dir * v : 0;
          if (s.t === 1) fx(self, ctx, 'skid', s.dir);
        } else self.vx = 0;
        if (s.t === DUSKWOLF.turnAt) {
          faceNil(self, ctx);
          if (self.facing !== s.dir) fx(self, ctx, 'turn');
        }
        ctx.attackBox(self, DUSKWOLF.body, 1);
        self.anim = 'recover';
        if (s.t >= DUSKWOLF.recover) {
          enter(s, 'ready');
          s.cooldown = DUSKWOLF.cooldown;
          release(self, ctx);
        }
        return;
      }
      default:
        break;
    }
    // Ready: prowl, or lope in and wait for a token.
    if (s.cooldown > 0) s.cooldown--;
    ctx.attackBox(self, DUSKWOLF.body, 1);
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, DUSKWOLF.prowl);
      self.anim = self.vx !== 0 ? 'move' : 'idle';
      return;
    }
    faceNil(self, ctx);
    const ahead = dxToNil(self, ctx) * self.facing;
    const inReach = inBand(self, ctx.player.y) && ahead > 0.4 && ahead <= DUSKWOLF.trigger;
    const go = canStep(self, ctx, HALF_W, self.facing) || canDrop(self, ctx, HALF_W, self.facing);
    self.vx = !inReach && ahead > DUSKWOLF.trigger * 0.7 && go ? self.facing * DUSKWOLF.run : 0;
    self.anim = self.vx !== 0 ? (self.onGround ? 'run' : 'attack') : 'idle';
    if (self.vx !== 0 && self.onGround && s.t % DUSKWOLF.dustEvery === 0) fx(self, ctx, 'lope');
    if (s.cooldown === 0 && inReach && self.onGround && claim(self, ctx, 'melee', windupOf() + secs(1.4))) {
      self.vx = 0;
      enter(s, 'windup');
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 1 });
      self.anim = 'windup';
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // A hit in the crouch spoils the pounce (a brave, quick player can stop it).
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = DUSKWOLF.interruptCooldown;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = 'death';
    release(self, ctx);
  },
};

export const DUSKWOLF_DEF: EnemyDef<DuskwolfState> = {
  id: 'duskwolf',
  name: 'Duskwolf',
  suit: 'H',
  role: 'crawler',
  size: 'M',
  hp: 24,
  // Its contact is the brain's (`DUSKWOLF.body` standing, the jaws in the leap): a jump over the leap is safe.
  contactDamage: 0,
  gold: 1,
  hitbox: { x: -15, y: -20, w: 30, h: 20 },
  knockback: 0.8,
  pogo: true,
  threat: 1,
  brain: DUSKWOLF_BRAIN,
  view: {
    // `assets/hearts/grids/hearts-duskwolf.grid.ts` (on the animation kit): 64×36 frames, the paws on the bottom row,
    // the body's centre on the frame's centre. The rates fit the brain (120 Hz): the crouch's 9 frames span its 60 ticks
    // (the glint frame from tick 57, `glintAt`); the leap's 5 its ≈ 30–50 airborne ticks; the skid's 6 its 72; the
    // death's 6 the 40.
    sheet: 'hearts-duskwolf',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 16 },
      run: { frames: 8, fps: 20 },
      windup: { frames: 9, fps: 17, loop: false },
      attack: { frames: 5, fps: 13, loop: false },
      recover: { frames: 6, fps: 9, loop: false },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 16, loop: false },
    },
    // The ember eyes (§12.7 accent).
    glow: { color: HEARTS.ramps['ember']![1]!, radius: 1 },
  },
};
