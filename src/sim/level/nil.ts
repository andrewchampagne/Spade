/**
 * Nil in a level (DESIGN_BIBLE §2.1, §3.3, §9.2): the drop-in from card dust, hearts (in `RunState`), hurt with
 * i-frames and knockback, hazards and the respawn at the last safe ground, death (a shatter), the Invincibility
 * Potion and Death Defiance, action poses (interact, drink, casts), and the clip + frame the view draws.
 * Movement itself is the controller's; this wraps it. Pure: it talks to the view only through `SimEvent`s.
 *
 * The weapon (`combat.ts`, P2-T06) runs around the controller: `pre()` buffers presses and starts swings, the
 * controller's `pogoProbe` asks it, `post()` resolves hits; the attack clips follow its swing.
 *
 * Seams for later tasks: `hurt()` is what P2-T07's `ctx.attackBox` calls (through `LevelSim.attackNil`); `pose()`
 * plays interact (P2-T08) and the casts (P2-T10).
 */
import type { Rng, RunState, SimEvent, WeaponDef } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import { DT, knockback, NO_INPUT, PLAYER_H, stepPlayer, touchesHazard, type ControllerEnv, type MoveMods, type PlayerInput, type PlayerState } from '../platformer/controller.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { FEEL, NIL, NIL_ATTACK_FRAMES, NIL_CLIPS, NIL_RUN_CYCLE_TILES } from '../tuning.ts';
import { createWeapon, type WeaponRuntime } from './combat.ts';
import type { RopeState } from '../platformer/rope.ts';
import type { HitRegistry } from './hits.ts';

export type NilPhase = 'dropin' | 'play' | 'respawn' | 'dead';
export type NilClip = keyof typeof NIL_CLIPS;
/** Clips another system plays on demand (`pose`). */
export type PoseClip = 'interact' | 'drink' | 'castQ' | 'castE' | 'castR';

export interface NilState {
  phase: NilPhase;
  /** Ticks spent in this phase. */
  phaseTick: number;
  /** What the view draws: atlas frame `${clip}/${frame}`. */
  clip: NilClip;
  frame: number;
  /** Ticks since `clip` started. */
  clipTick: number;
  /** White-flash ticks left (hurt). */
  flash: number;
  /** Invulnerable ticks from the potion or Death Defiance (i-frames from hits live on the player). */
  invuln: number;
  /** Debug god mode (`__SPADE__.god`). */
  god: boolean;
  /** True while nothing can hurt Nil (brains read it). */
  invulnerable: boolean;
  /** Ground distance run (tiles) since the run started: drives the run cycle. */
  runDist: number;
  /** Ticks since landing, since the double jump. */
  landTick: number;
  airJumpTick: number;
  /** True from the drop-in landing until Nil first moves (holds the landing crouch). */
  dropLand: boolean;
  /** An action clip over movement: its frames run over `rise` ticks (default `len`) and it holds the last until `len`. */
  pose: { clip: PoseClip; tick: number; len: number; rise?: number } | null;
  /** The last safe ground: the body's top-left (sub-units). */
  safeX: number;
  safeY: number;
}

export interface NilHost {
  readonly map: TileMap;
  readonly run: RunState;
  readonly player: PlayerState;
  readonly mods: MoveMods;
  /** The hittable registry (the weapon strikes what is in it). */
  readonly hits: HitRegistry;
  /** Nil's weapon (the run's, else the Edge) and the level's combat stream. */
  readonly weapon: WeaponDef;
  readonly rng: Rng;
  /** The level tick (for the chain timer). */
  tick(): number;
  event(e: SimEvent): void;
  /** Called after a teleport so the view does not interpolate across it. */
  snapPrev(): void;
  /** Hearts gone and no Death Defiance: the death has played out. */
  died(): void;
  /** P2-T08 mechanics for the controller: the level's ropes and its gust field. */
  readonly ropes?: RopeState[];
  windAt?(x: number, y: number): number;
  /**
   * Poseidon's bubble: asked once per hit that would cost hearts; true means it popped and took the hit (no damage, no
   * knockback). Returns the i-frames (ticks) to grant, or 0 when there is no bubble.
   */
  absorb?(): number;
  /** Nil jumped in mid-air (Iris's wind aura, 2026-12-11). */
  airJumped?(): void;
  /** A hit cost Nil hearts (the void bar fills, 2026-12-11). */
  wounded?(hearts: number): void;
}

export interface Nil {
  readonly state: NilState;
  /** The weapon runtime (its `state.swing` drives the attack clips). */
  readonly weapon: WeaponRuntime;
  /** One tick (the level sim calls this instead of `stepPlayer`). */
  step(input: PlayerInput): void;
  /**
   * Damage from an enemy, projectile or the pursuit front (DESIGN_BIBLE §3.3): `hearts` (1, heavy 2), knockback
   * away from `fromX` (full-grid tiles). Returns false when Nil is invulnerable or not in play.
   */
  hurt(hearts: number, fromX: number): boolean;
  /** Plays an action clip (interact, drink, casts) over movement; `ticks` defaults to the clip's length. */
  pose(clip: PoseClip, ticks?: number, rise?: number): void;
  /** P2-T08: an outside hazard touched Nil (the pursuit front): as spikes do (no-op unless in play). */
  hazard(): void;
}

const clipLen = (c: NilClip): number => NIL_CLIPS[c].frames * NIL_CLIPS[c].ticks;
const pos = (p: PlayerState): { x: number; y: number } => ({ x: (p.x + p.w / 2) / SUB, y: (p.y + p.h) / SUB });

/** Safe ground (DESIGN_BIBLE §3.3): standing on solid (not crumbling, not a bridge or gate), ≥ 1 tile from a hazard. */
export function isSafeGround(map: TileMap, p: PlayerState): boolean {
  if (!p.grounded || (p.y + p.h) % SUB !== 0) return false;
  const feet = (p.y + p.h) / SUB;
  const x0 = Math.floor(p.x / SUB);
  const x1 = Math.floor((p.x + p.w - 1) / SUB);
  let support = false;
  for (let tx = x0; tx <= x1; tx++) {
    const t = map.get(tx, feet);
    if (t === T.Solid || t === T.Frame || t === T.OneWay) support = true;
    else if (t !== T.Empty) return false;
  }
  if (!support) return false;
  const m = NIL.safeMargin;
  const top = Math.floor(p.y / SUB);
  for (let ty = top - m; ty <= feet; ty++) for (let tx = x0 - m; tx <= x1 + m; tx++) if (map.isHazard(tx, ty)) return false;
  return true;
}

export function createNil(host: NilHost): Nil {
  const { map, run, player: p, mods } = host;
  const s: NilState = {
    phase: 'dropin', phaseTick: 0, clip: 'dropin', frame: 0, clipTick: 0, flash: 0, invuln: 0, god: false, invulnerable: true,
    runDist: 0, landTick: 1e9, airJumpTick: 1e9, dropLand: false, pose: null, safeX: p.x, safeY: p.y,
  };
  const cue = (id: string): void => host.event({ kind: 'cue', id, ...pos(p) });
  const vfx = (id: string, dir?: number): void => host.event({ kind: 'vfx', id, ...pos(p), ...(dir !== undefined ? { dir } : {}) });

  /** Controller events → cues and VFX (DESIGN_BIBLE §16.3 player ids). */
  const onMove = (ev: string): void => {
    switch (ev) {
      case 'jump':
        cue('player.jump');
        vfx('nil.dust', p.facing);
        break;
      case 'wallJump':
        cue('player.jump');
        vfx('nil.dust', p.facing);
        break;
      case 'airJump':
        s.airJumpTick = 0;
        cue('player.double-jump');
        vfx('nil.cardflash');
        host.airJumped?.();
        break;
      case 'land':
        s.landTick = 0;
        cue('player.land');
        vfx('nil.dust');
        break;
      case 'dash':
        weapon.cancel(true);
        cue('player.dash');
        vfx('nil.dash', p.dashDir);
        break;
      case 'pogo':
        weapon.onPogo();
        cue('player.pogo');
        break;
      case 'bounce':
        cue('level.bounce');
        break;
      case 'vine':
        cue('level.vine');
        break;
      case 'ladder':
        cue('level.ladder');
        break;
      case 'rope':
        cue('level.rope');
        break;
    }
  };
  const weapon = createWeapon({ map, player: p, mods, run, hits: host.hits, rng: host.rng, def: host.weapon, tick: host.tick, event: host.event });
  const env: ControllerEnv = {
    map, mods, emit: onMove, pogoProbe: () => weapon.pogoProbe(),
    ...(host.ropes ? { ropes: host.ropes } : {}),
    ...(host.windAt ? { windAt: host.windAt } : {}),
  };

  const isInvulnerable = (): boolean => s.god || s.invuln > 0 || p.iframes > 0 || s.phase !== 'play';

  /** Poseidon's bubble takes this hit: true (and a few i-frames) when it was up. */
  const shielded = (): boolean => {
    const grace = host.absorb?.() ?? 0;
    if (grace <= 0) return false;
    s.invuln = Math.max(s.invuln, grace);
    s.invulnerable = true;
    return true;
  };

  const setPhase = (phase: NilPhase): void => {
    s.phase = phase;
    s.phaseTick = 0;
  };

  const die = (): void => {
    setPhase('dead');
    s.pose = null;
    cue('player.death');
    host.event({ kind: 'shake', trauma: NIL.heavyTrauma });
  };

  /** Takes hearts (with feedback); returns true if Nil is still standing. */
  const damage = (hearts: number): boolean => {
    const lost = Math.min(run.hearts, Math.max(1, Math.round(hearts)));
    run.hearts -= lost;
    run.stats.heartsLost += lost;
    host.wounded?.(lost);
    s.flash = NIL.flashTicks;
    s.pose = null;
    cue(hearts >= 2 ? 'player.hurt.heavy' : 'player.hurt');
    vfx('nil.hurt');
    host.event({ kind: 'shake', trauma: hearts >= 2 ? NIL.heavyTrauma : NIL.hurtTrauma });
    host.event({ kind: 'hitstop', ticks: FEEL.hitStopHurt });
    if (run.hearts > 0) return true;
    if (run.deathDefiance) {
      // §9.2: revive at 3 with 2 s invulnerable and a burst (P2-T07 pushes enemies 2 tiles on `nil.defy`).
      run.deathDefiance = false;
      run.hearts = Math.min(run.maxHearts, NIL.defyHearts);
      s.invuln = NIL.defyTicks;
      cue('player.revive');
      vfx('nil.defy');
      return true;
    }
    die();
    return false;
  };

  const respawn = (): void => {
    p.x = s.safeX;
    p.y = s.safeY;
    p.h = PLAYER_H; // safeY is a standing body's top (P2-T16.2: Nil may have been crouched)
    p.crouch = false;
    p.wallSlide = 0;
    p.remX = p.remY = 0;
    p.vx = p.vy = 0;
    p.knock = 0;
    p.dashTicks = 0;
    weapon.cancel();
    p.grounded = true;
    p.iframes = FEEL.iframesTicks;
    host.snapPrev();
    vfx('nil.respawn');
  };

  /** A hazard touch (spikes, liquid, the pit, P2-T08's pursuit front): a heart unless invulnerable, the fade, the respawn. */
  const hazard = (): void => {
    const alive = isInvulnerable() ? true : shielded() ? true : damage(NIL.hazardHearts);
    if (alive) {
      setPhase('respawn');
      p.vx = p.vy = 0;
      cue('player.hazard');
    }
  };

  /** Frame `i` of a clip held `ticks` each since the clip began (looping or held on the last). */
  const timed = (clip: NilClip, loop = false): number => {
    const c = NIL_CLIPS[clip];
    const f = Math.floor((s.clip === clip ? s.clipTick : 0) / Math.max(1, c.ticks));
    return loop ? f % c.frames : Math.min(c.frames - 1, f);
  };

  const pickClip = (): [NilClip, number] => {
    if (s.phase === 'dead') return ['death', Math.min(NIL_CLIPS.death.frames - 1, Math.floor(s.phaseTick / NIL_CLIPS.death.ticks))];
    if (s.phase === 'respawn') return ['hurt', 1];
    if (s.phase === 'dropin') {
      if (s.phaseTick < NIL.dropInFormTicks) return ['dropin', Math.min(2, Math.floor(s.phaseTick / NIL_CLIPS.dropin.ticks))];
      return ['dropin', 3];
    }
    if (p.knock > 0) return ['hurt', timed('hurt')];
    if (p.dashTicks > 0) {
      // P3-AN-T03: the burst, two streak frames, the brake.
      const t = FEEL.dashTicks - p.dashTicks;
      return ['dash', t < 3 ? 0 : p.dashTicks > 9 ? 1 : p.dashTicks > 4 ? 2 : 3];
    }
    const sw = weapon.state.swing;
    if (sw) {
      const f = sw.tick / sw.total;
      let frame = 0;
      for (let i = 0; i < NIL_ATTACK_FRAMES.length; i++) if (f >= NIL_ATTACK_FRAMES[i]!) frame = i;
      // Chains longer than Nil's three side clips (a longer chain) reuse them in turn.
      const clip: NilClip = sw.kind === 'side' ? (`side${(sw.index % 3) + 1}` as NilClip) : sw.kind;
      return [clip, frame];
    }
    // P2-T08 / P3-AN-T03: on a ladder the climb cycles once per tile climbed (hand over hand); hanging on a vine or a
    // rope holds its first frame.
    if (p.ladder >= 0) {
      const n = NIL_CLIPS.climb.frames;
      return ['climb', ((Math.floor(((p.y + p.h) / SUB) * n) % n) + n) % n];
    }
    if (p.vine >= 0 || p.rope >= 0) return ['climb', 0];
    if (s.pose) return [s.pose.clip, Math.min(NIL_CLIPS[s.pose.clip].frames - 1, Math.floor((s.pose.tick * NIL_CLIPS[s.pose.clip].frames) / (s.pose.rise ?? s.pose.len)))];
    if (p.wallSlide !== 0) return ['wall', timed('wall', true)];
    if (!p.grounded) {
      if (s.airJumpTick < NIL.airJumpTicks) return ['airjump', Math.min(NIL_CLIPS.airjump.frames - 1, Math.floor(s.airJumpTick / NIL_CLIPS.airjump.ticks))];
      if (p.vy < -FEEL.apexThreshold) return ['rise', timed('rise')];
      // The apex: still rising, weightless, just turning to fall.
      if (p.vy < FEEL.apexThreshold) return ['apex', p.vy < -FEEL.apexThreshold / 3 ? 0 : p.vy < FEEL.apexThreshold / 3 ? 1 : 2];
      return ['fall', timed('fall', true)];
    }
    if (p.crouch) return ['crouch', timed('crouch')];
    if (s.dropLand) return ['dropin', s.phaseTick < NIL_CLIPS.dropin.ticks ? 4 : 5];
    if (Math.abs(p.vx) > 0.5) return ['run', Math.floor((s.runDist / NIL_RUN_CYCLE_TILES) * NIL_CLIPS.run.frames) % NIL_CLIPS.run.frames];
    if (s.landTick < NIL.landTicks) return ['land', Math.min(NIL_CLIPS.land.frames - 1, Math.floor(s.landTick / NIL_CLIPS.land.ticks))];
    return ['idle', timed('idle', true)];
  };

  const updateClip = (): void => {
    const picked = pickClip();
    const clip = picked[0];
    let frame = picked[1];
    if (clip !== s.clip) {
      s.clipTick = 0;
      if (clip === 'run') {
        // Start on the push-off frame, one eighth into the cycle.
        s.runDist = NIL_RUN_CYCLE_TILES / NIL_CLIPS.run.frames;
        frame = 1;
      }
    } else {
      s.clipTick++;
      // A foot plants on run frames 0 and 5 (the step cue).
      if (clip === 'run' && frame !== s.frame && frame % (NIL_CLIPS.run.frames / 2) === 0) cue('player.step');
    }
    s.clip = clip;
    s.frame = frame;
  };

  const stepPlay = (input: PlayerInput): void => {
    // §9.2: key 1 drinks the Invincibility Potion.
    if (input.potion && run.potions > 0 && !s.pose && p.knock === 0) {
      run.potions--;
      s.invuln = Math.max(s.invuln, NIL.potionTicks);
      s.pose = { clip: 'drink', tick: 0, len: clipLen('drink') };
      cue('player.drink');
    }
    const canAct = p.knock === 0 && p.dashTicks === 0;
    const inp = weapon.pre(input, canAct);
    if (weapon.state.swing?.tick === 0) s.pose = null; // a swing cancels an action pose
    stepPlayer(p, inp, env);
    weapon.post();
    if (p.grounded && Math.abs(p.vx) > 0.5) s.runDist += Math.abs(p.vx) * DT;
    if (s.dropLand && (Math.abs(p.vx) > 0.5 || !p.grounded || weapon.state.swing !== null || s.phaseTick >= NIL.dropInLandTicks)) s.dropLand = false;
    // Hazards: a heart (unless invulnerable), then the fade and the respawn at the last safe ground.
    if (touchesHazard(map, p) || p.y > map.h * SUB) {
      hazard();
      return;
    }
    if (p.knock === 0 && p.dashTicks === 0 && isSafeGround(map, p)) {
      s.safeX = p.x;
      s.safeY = p.y + p.h - PLAYER_H;
    }
  };

  return {
    state: s,
    weapon,
    step(input) {
      if (s.flash > 0) s.flash--;
      if (s.invuln > 0) s.invuln--;
      if (s.landTick < 1e9) s.landTick++;
      if (s.airJumpTick < 1e9) s.airJumpTick++;
      if (s.pose && ++s.pose.tick >= s.pose.len) s.pose = null;
      switch (s.phase) {
        case 'dropin':
          if (s.phaseTick === 0) {
            cue('player.dropin');
            vfx('nil.carddust');
          }
          if (s.phaseTick >= NIL.dropInFormTicks) {
            stepPlayer(p, NO_INPUT, env);
            if (p.grounded) {
              setPhase('play');
              s.dropLand = true;
              s.safeX = p.x;
              s.safeY = p.y;
              s.landTick = 1e9; // the drop-in's own landing crouch shows instead of `land`
              break;
            }
          }
          s.phaseTick++;
          break;
        case 'respawn':
          s.phaseTick++;
          if (s.phaseTick === Math.floor(NIL.hazardFade / 2)) respawn();
          if (s.phaseTick >= NIL.hazardFade) setPhase('play');
          break;
        case 'dead':
          stepPlayer(p, NO_INPUT, env);
          s.phaseTick++;
          if (s.phaseTick === NIL.shatterFrame * NIL_CLIPS.death.ticks) vfx('nil.shatter');
          if (s.phaseTick === NIL.deathTicks) host.died();
          break;
        case 'play':
          s.phaseTick++;
          stepPlay(input);
          break;
      }
      updateClip();
      s.invulnerable = isInvulnerable();
    },
    hurt(hearts, fromX) {
      if (isInvulnerable()) return false;
      if (shielded()) return true; // the bubble took it: the shot or blow is spent, Nil is untouched
      weapon.cancel();
      if (damage(hearts)) knockback(p, fromX);
      s.invulnerable = isInvulnerable();
      return true;
    },
    hazard() {
      if (s.phase === 'play') hazard();
    },
    pose(clip, ticks, rise) {
      if (s.phase !== 'play') return;
      const len = Math.max(1, ticks ?? clipLen(clip));
      s.pose = rise !== undefined ? { clip, tick: 0, len, rise: Math.max(1, Math.min(len, rise)) } : { clip, tick: 0, len };
    },
  };
}
