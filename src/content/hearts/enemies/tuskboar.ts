/**
 * Tuskboar (`tuskboar`, ♥ crawler, L; P3-HE-T04, the user: "mostly beast focused ... they move quick and are large"): a
 * hulking deep-teal boar of the Heartwood, a crest of ember bristles along its spine, long snow tusks. It roots about
 * its patch of the forest floor; with Nil in sight within 9 tiles (the hunt, `hunt.ts`) it squares up, trotting to get
 * him level and ahead, and charges in its turn (a hunt melee token for the windup and the charge).
 * **The charge:** with Nil about level within ≈ 9 tiles ahead, a 66-tick windup (it scrapes a forehoof twice, head
 * lowered, a glint on the tusks on the windup's last frame; a snort and a scrape) → a straight charge at ≈ 15 tiles/s
 * along its facing, **through and past** Nil's mark (≤ 12 tiles), its whole front a 1-heart box at body height (a jump
 * clears it) → it pulls up short of a ledge end (it never runs off one) in a skid, then turns. **A wall stuns it**
 * 1.2 s (dazed: no contact, free hits), then it shakes it off. Its contact is its own (the standing body,
 * `TUSKBOAR.body`). A hit in the windup spoils the charge. Answer: jump the charge, or bait it into a wall. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, faceNil, ledgeAhead, newAwareness, patrol, sense, wallAhead, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { HEARTS } from '../../palettes.ts';
import { claim, HUNT, patrolRange, release } from './hunt.ts';

/** Starting values (ticks, tiles, tiles/s; P3-HE-T04). The code owns them from here on; tuning goes in the progress file. */
export const TUSKBOAR = {
  aware: HUNT.awareCrawler,
  patrolRange: 3,
  /** Rooting about (patrol) and squaring up (closing) speeds. */
  walk: 1.5,
  trot: 3.5,
  notice: secs(0.25),
  cooldown: HUNT.cooldown,
  windup: secs(0.55),
  /** It winds up with Nil this far ahead or nearer (tiles), his feet within `level` of its own. */
  trigger: 9,
  level: 1.1,
  /** The charge: speed (tiles/s), how far past Nil's mark it runs (tiles), its shortest and longest runs. */
  speed: 15,
  past: 4,
  minRun: 4,
  reach: 12,
  /** It pulls up this far (tiles) short of a ledge end, so the skid never carries it off. */
  brake: 0.5,
  /** The skid out of the charge (ticks, at `skidSpeed` × the charge's speed), the turn to Nil, the whole recovery. */
  skid: 20,
  skidSpeed: 0.45,
  turnAt: 50,
  recover: secs(0.7),
  /** A wall: dazed this long (no contact, free hits), the camera's thud. */
  daze: secs(1.2),
  shake: 0.45,
  /** A hit in the windup spoils it (cooldown after). */
  interruptCooldown: secs(0.6),
  /** Its standing body (contact, the brain's: px from the feet). */
  body: { x: -20, y: -26, w: 40, h: 26 } satisfies PxBox,
  /** The charge's front (px from the feet, facing right): head, tusks and shoulders, ≤ 2 tiles high (a jump clears it). */
  gore: { x: -4, y: -26, w: 32, h: 26 } satisfies PxBox,
  /**
   * Presentational: the windup tick of the view's glint frame (its last; the def's fps) and of its two hoof drags
   * (frames 2 and 4); charge dust, daze stars.
   */
  glintAt: 63,
  scrapeAt: [16, 32],
  dustEvery: 5,
  starsEvery: 30,
} as const;

const HALF_W = 22 / 16;
const CUE = 'enemy.tuskboar';

export type TuskboarStage = 'ready' | 'windup' | 'charge' | 'recover' | 'dazed';

export interface TuskboarState {
  mem: Awareness;
  stage: TuskboarStage;
  t: number;
  cooldown: number;
  homeX: number;
  range: number;
  /** The charge's direction, its length (tiles) and how far it has run. */
  dir: 1 | -1;
  goal: number;
  ran: number;
}

const windupOf = (): number => Math.max(TUSKBOAR.windup, ACTORS.minWindup);

/** A presentational effect at the feet: `hearts.tuskboar.<what>`. */
function fx(self: Actor<TuskboarState>, ctx: ActorContext, what: string, dir: number = self.facing): void {
  ctx.emit({ kind: 'vfx', id: `hearts.tuskboar.${what}`, x: self.x, y: self.y, dir });
}

function enter(s: TuskboarState, stage: TuskboarStage): void {
  s.stage = stage;
  s.t = 0;
}

/** A ledge end within `step` + the brake ahead (only on the ground)? */
const ledgeNear = (self: Actor<TuskboarState>, ctx: ActorContext, dir: 1 | -1, step: number): boolean =>
  self.onGround && ledgeAhead(self, ctx, HALF_W + step + TUSKBOAR.brake, dir);

/** Ends the attack in the ready stage: the cooldown, the token back, facing Nil. */
function done(self: Actor<TuskboarState>, ctx: ActorContext): void {
  enter(self.state, 'ready');
  self.state.cooldown = TUSKBOAR.cooldown;
  release(self, ctx);
}

export const TUSKBOAR_BRAIN: EnemyBrain<TuskboarState> = {
  init(self) {
    return { mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x, range: patrolRange(self, TUSKBOAR.patrolRange), dir: self.facing, goal: 0, ran: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, TUSKBOAR.aware, 1);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, TUSKBOAR.notice);
    s.t++;
    switch (s.stage) {
      case 'windup': {
        self.vx = 0;
        const len = windupOf();
        if (s.t < len * 0.6) faceNil(self, ctx);
        ctx.attackBox(self, TUSKBOAR.body, 1);
        self.anim = 'windup';
        if (s.t === TUSKBOAR.glintAt) fx(self, ctx, 'glint');
        if (s.t === TUSKBOAR.scrapeAt[0] || s.t === TUSKBOAR.scrapeAt[1]) fx(self, ctx, 'scrape');
        if (s.t >= len) {
          // Straight along its facing, through Nil's mark at the release and on past it.
          s.dir = self.facing;
          const d = dxToNil(self, ctx) * s.dir;
          s.goal = Math.min(TUSKBOAR.reach, Math.max(TUSKBOAR.minRun, d + TUSKBOAR.past));
          s.ran = 0;
          enter(s, 'charge');
          ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 0.5 });
          fx(self, ctx, 'charge', s.dir);
          self.anim = 'attack';
        }
        return;
      }
      case 'charge': {
        const step = TUSKBOAR.speed / TICK_HZ;
        if (wallAhead(self, ctx, HALF_W + step, s.dir)) {
          // Head first into a wall: dazed.
          self.vx = 0;
          enter(s, 'dazed');
          ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x + s.dir * HALF_W, y: self.y - 0.8 });
          ctx.emit({ kind: 'shake', trauma: TUSKBOAR.shake });
          fx(self, ctx, 'impact', s.dir);
          self.anim = 'dazed';
          return;
        }
        if (s.ran >= s.goal || ledgeNear(self, ctx, s.dir, step) || !self.onGround) {
          self.vx = 0;
          enter(s, 'recover');
          fx(self, ctx, 'skid', s.dir);
          self.anim = 'recover';
          return;
        }
        self.vx = s.dir * TUSKBOAR.speed;
        s.ran += step;
        ctx.attackBox(self, TUSKBOAR.gore, 1);
        if (s.t % TUSKBOAR.dustEvery === 1) fx(self, ctx, 'gallop', s.dir);
        self.anim = 'attack';
        return;
      }
      case 'recover': {
        // The skid (braced forelegs; never off a ledge), then it turns to face Nil (the punish: its rump is open).
        if (s.t <= TUSKBOAR.skid) {
          const v = TUSKBOAR.speed * TUSKBOAR.skidSpeed * (1 - s.t / TUSKBOAR.skid) ** 2;
          const stepOk = !wallAhead(self, ctx, HALF_W + v / TICK_HZ, s.dir) && !(self.onGround && ledgeAhead(self, ctx, HALF_W + v / TICK_HZ, s.dir));
          self.vx = stepOk ? s.dir * v : 0;
        } else self.vx = 0;
        if (s.t === TUSKBOAR.turnAt) {
          faceNil(self, ctx);
          if (self.facing !== s.dir) fx(self, ctx, 'turn');
        }
        ctx.attackBox(self, TUSKBOAR.body, 1);
        self.anim = 'recover';
        if (s.t >= TUSKBOAR.recover) done(self, ctx);
        return;
      }
      case 'dazed': {
        // Stars round its head; no contact; it takes hits freely. Then it shakes it off and turns to Nil.
        self.vx = 0;
        self.anim = 'dazed';
        if (s.t % TUSKBOAR.starsEvery === 0) fx(self, ctx, 'daze');
        if (s.t >= TUSKBOAR.daze) {
          faceNil(self, ctx);
          done(self, ctx);
        }
        return;
      }
      default:
        break;
    }
    // Ready: root about, or square up and wait for a token.
    if (s.cooldown > 0) s.cooldown--;
    ctx.attackBox(self, TUSKBOAR.body, 1);
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, TUSKBOAR.walk);
      self.anim = self.vx !== 0 ? 'move' : 'idle';
      return;
    }
    faceNil(self, ctx);
    const ahead = dxToNil(self, ctx) * self.facing;
    const level = Math.abs(ctx.player.y - self.y) <= TUSKBOAR.level;
    const inReach = level && ahead > 0.4 && ahead <= TUSKBOAR.trigger;
    self.vx = !inReach && ahead > TUSKBOAR.trigger * 0.6 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * TUSKBOAR.trot : 0;
    self.anim = self.vx !== 0 ? 'move' : 'idle';
    if (s.cooldown === 0 && inReach && self.onGround && claim(self, ctx, 'melee', windupOf() + secs(1.9))) {
      self.vx = 0;
      enter(s, 'windup');
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 1 });
      self.anim = 'windup';
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // A hit in the windup spoils the charge.
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = TUSKBOAR.interruptCooldown;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = 'death';
    release(self, ctx);
  },
};

export const TUSKBOAR_DEF: EnemyDef<TuskboarState> = {
  id: 'tuskboar',
  name: 'Tuskboar',
  suit: 'H',
  role: 'crawler',
  size: 'L',
  hp: 32,
  // Its contact is the brain's (`TUSKBOAR.body` standing, the front in the charge, none while dazed).
  contactDamage: 0,
  gold: 2,
  hitbox: { x: -22, y: -28, w: 44, h: 28 },
  knockback: 0.4,
  pogo: true,
  threat: 1.25,
  brain: TUSKBOAR_BRAIN,
  view: {
    // `assets/hearts/grids/hearts-tuskboar.grid.ts` (on the animation kit): 80×40 frames, the hooves on the bottom row,
    // the body's centre on the frame's centre. The rates fit the brain (120 Hz): the windup's 9 frames span its 66 ticks
    // (the glint frame from tick 63, `glintAt`); the gallop loops; the skid's 6 its 84; the daze loops over its 144;
    // the death's 6 the 40.
    sheet: 'hearts-tuskboar',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 16 },
      windup: { frames: 9, fps: 15.3, loop: false },
      attack: { frames: 6, fps: 24 },
      recover: { frames: 6, fps: 8, loop: false },
      dazed: { frames: 4, fps: 6 },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 16, loop: false },
    },
    // The ember bristle crest and eyes (§12.7 accent).
    glow: { color: HEARTS.ramps['ember']![1]!, radius: 1 },
  },
};
