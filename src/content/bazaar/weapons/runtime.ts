/**
 * BAZAAR's weapon runtime (P3-BZ-T04–T06): the framework's `createWeapon` (chain, buffer, up/down, pogo, lunge,
 * recoil) wrapped with what the three bazaar weapons add and the frozen runtime does not run yet (Request #7):
 * - **charge** (Maul): a side swing still held at the end of its startup turns into a charge; held to
 *   `charge.ticks` from the press it is charged (glint), and the release slams (ground) or plunges (air) into a
 *   ground shockwave; released early, the normal swing plays from its start;
 * - **darts** (Darts): a swing with no target within `flickReach` tiles in front throws a fan of darts instead of
 *   the flick box; a down-thrown dart that strikes a pogo-able target (or spikes) within `bounceBelow` tiles under
 *   Nil bounces him;
 * - **lunge i-frames** (Rapier): the chain swing with `lunge` px passes through enemies (short i-frames);
 * - the swing cues renamed `weapon.<id>.*`, and the hook context carries the run and Nil's position (Ardor).
 * It returns a `WeaponRuntime` (the interface `nil.ts` drives) whose `state.ext` the view reads. Until Phase 4 calls
 * `hooks.runtime` (Request #7), the game runs the def's plain data through `createWeapon`. Pure.
 */
import type { HitInfo, RunState, SimEvent, SwingDef } from '../../../schema/index.ts';
import { createWeapon, type SwingKind, type SwingState, type WeaponHost, type WeaponRuntime, type WeaponState } from '../../../sim/level/combat.ts';
import { damageMods, resolveDamage } from '../../../sim/level/damage.ts';
import { pxBoxToTiles, type Hittable, type TileBox } from '../../../sim/level/hits.ts';
import { moveY, SUB } from '../../../sim/platformer/collide.ts';
import { DT, FEEL, type PlayerInput } from '../../../sim/platformer/controller.ts';
import { T } from '../../../sim/platformer/tilemap.ts';
import { COMBAT } from '../../../sim/tuning.ts';
import type { BazaarHookContext } from './ardor.ts';

/** The Maul's hold-to-charge, slam, plunge and shockwave (DESIGN_BIBLE §7.2). */
export interface ChargeExt {
  /** Ticks held (from the press) to charge. */
  readonly ticks: number;
  /** The slam (ground) and the plunge's strike. */
  readonly slam: SwingDef;
  /** Plunge speed (tiles/s down) and its box under the feet (px). */
  readonly plunge: { readonly speed: number; readonly box: SwingDef['box']; readonly maxTicks: number };
  /** The ground shockwave: tiles each way, tiles/s, its strike (box px around the head, feet-relative). */
  readonly wave: { readonly reach: number; readonly speed: number; readonly swing: SwingDef };
}

/** The Darts' fan, flick and bounce (§7.2). */
export interface DartsExt {
  readonly count: number;
  readonly spreadDeg: number;
  /** Tiles/s and range (tiles). */
  readonly speed: number;
  readonly range: number;
  /** Per-dart strike (damage, knockback, hit-stop); its box is the dart's own. */
  readonly dart: SwingDef;
  /** A target within this many tiles in front of Nil's body: the flick (the swing's box) instead of darts. */
  readonly flickReach: number;
  /** A down dart striking a pogo-able target within this many tiles below the feet bounces Nil at `bounceVy`. */
  readonly bounceBelow: number;
  readonly bounceVy: number;
}

export interface BazaarExt {
  readonly charge?: ChargeExt;
  readonly darts?: DartsExt;
  /** I-frames (ticks) kept topped up while a lunging swing is active (Rapier: through enemies). */
  readonly lungeIframes?: number;
}

export interface Dart {
  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  t: number;
  readonly life: number;
  readonly down: boolean;
  /** The throw it belongs to (one bounce per throw). */
  readonly throwId: number;
  alive: boolean;
}

export interface Wave {
  /** Head position (tiles) and the ground line (feet). */
  x: number;
  readonly feet: number;
  readonly dir: 1 | -1;
  dist: number;
  /** Shared with the slam: a target the slam hit is not hit again. */
  readonly hit: number[];
  alive: boolean;
}

/** What the view reads (`sim.state.weapon.ext`). */
export interface WeaponExtState {
  /** Ticks held while charging (−1: not charging) and whether it is charged. */
  charge: number;
  charged: boolean;
  /** The slam: ticks since it started (−1: none) and whether it came from a plunge. */
  slam: number;
  plunge: boolean;
  /** True while falling in the plunge. */
  plunging: boolean;
  /** The darts and waves in flight (the dead ones drop out the next tick). */
  readonly darts: Dart[];
  readonly waves: Wave[];
  /** Ticks since the last dart bounce (−1: none yet). */
  bounce: number;
  /** Ticks since the last Ardor heal (−1: none yet). */
  ardor: number;
}

export type BazaarWeaponState = WeaponState & { readonly ext: WeaponExtState };

/** The input field Phase 4 adds (Request #7): the attack key is held this tick. */
type HeldInput = PlayerInput & { readonly attackHeld?: boolean };

const ZERO_BOX = { x: 0, y: 0, w: 0, h: 0 } as const;

export function createBazaarWeapon(host: WeaponHost, ext: BazaarExt): WeaponRuntime & { readonly state: BazaarWeaponState } {
  const { def, player: p, map, run, hits } = host;
  const id = def.id;
  const cx = (): number => (p.x + p.w / 2) / SUB;
  const feet = (): number => (p.y + p.h) / SUB;
  const event = (e: SimEvent): void => host.event(e);
  const cue = (c: string, x = cx(), y = feet()): void => event({ kind: 'cue', id: `weapon.${id}.${c}`, x, y });
  const vfx = (v: string, x = cx(), y = feet(), dir: number = p.facing): void => event({ kind: 'vfx', id: `bazaar.${id}.${v}`, x, y, dir });

  // The hook context: the run (Ardor's carry-over) and Nil's position (its heal burst).
  const hookCtx: BazaarHookContext = {
    heal(hearts) {
      run.hearts = Math.min(run.maxHearts, run.hearts + hearts);
    },
    counters: {},
    emit: event,
    run: run as RunState,
    at: () => ({ x: cx(), y: feet() }),
  };
  const onHit = def.hooks?.onHit;
  // The base runtime: its swing cues are replaced by ours (`weapon.<id>.swing…`, emitted at the start below).
  const base = createWeapon({
    ...host,
    def: { ...def, hooks: onHit ? { onHit: (d) => onHit(d, hookCtx) } : {} },
    event: (e) => {
      if (e.kind === 'cue' && e.id.startsWith('player.slash')) return;
      event(e);
    },
  });
  const xs: WeaponExtState = { charge: -1, charged: false, slam: -1, plunge: false, plunging: false, darts: [], waves: [], bounce: -1, ardor: -1 };
  const s = Object.assign(base.state, { ext: xs }) as BazaarWeaponState;
  const box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const found: Hittable[] = [];
  let lastSwing = 0;
  let held = 0;
  let slamHit: number[] = [];
  let plungeTicks = 0;
  let throws = 0;
  let bouncedThrow = 0;
  const ardorHeals = (): number => hookCtx.counters['ardorHeals'] ?? 0;
  let heals = 0;

  /** Strikes everything in `b` not in `already` (one hit per target per strike), as `combat.ts` resolves a swing. */
  const strike = (b: TileBox, sw: SwingDef, dir: SwingKind, already: number[], source: HitInfo['source'], single = false): Hittable | null => {
    hits.overlapping(b, found);
    let stop = 0;
    let trauma = 0;
    let first: Hittable | null = null;
    for (const h of found) {
      if (already.includes(h.uid)) continue;
      already.push(h.uid);
      const mods = damageMods({ run, levelTick: host.tick() });
      const roll = mods.critChance > 0 ? host.rng.next() : 1;
      const out = resolveDamage(sw.damage, mods, roll, { boss: h.boss ?? false, hp: h.hp?.(), maxHp: h.maxHp?.() });
      const info: HitInfo = {
        damage: out.damage, source, dir, fromX: cx(), crit: out.crit,
        stagger: sw.stagger ?? false, breaksShield: sw.breaksShield ?? false, knockback: sw.knockback,
      };
      const hb = h.box();
      const sx = (Math.max(b.x0, hb.x0) + Math.min(b.x1, hb.x1)) / 2;
      const sy = (Math.max(b.y0, hb.y0) + Math.min(b.y1, hb.y1)) / 2;
      const r = h.onHit(info);
      first ??= h;
      if (r.blocked) {
        cue('clang', sx, sy);
        event({ kind: 'vfx', id: 'hit.clang', x: sx, y: sy, dir: p.facing });
        stop = Math.max(stop, sw.hitstop);
      } else {
        s.hitsLanded++;
        cue('hit', sx, sy);
        if (r.killed) event({ kind: 'cue', id: 'player.kill', x: sx, y: sy });
        event({ kind: 'vfx', id: `hit.spark.${dir}`, x: sx, y: sy, dir: p.facing });
        if (out.crit) event({ kind: 'vfx', id: 'hit.crit', x: sx, y: sy });
        stop = Math.max(stop, r.killed ? COMBAT.killHitstop : sw.hitstop);
        trauma = Math.max(trauma, r.killed ? COMBAT.killTrauma : COMBAT.hitTrauma);
        def.hooks?.onHit?.(r.taken, hookCtx);
      }
      if (single) break;
    }
    if (stop > 0) event({ kind: 'hitstop', ticks: stop });
    if (trauma > 0) event({ kind: 'shake', trauma });
    return first;
  };

  // ---- the Maul: charge, slam, plunge, shockwave
  const ch = ext.charge;
  const slamBox = (): TileBox => pxBoxToTiles(cx(), feet(), p.facing, xs.plunging ? ch!.plunge.box : ch!.slam.box, box);
  const slamLive = (): boolean => !!ch && xs.slam >= ch.slam.startup && xs.slam < ch.slam.startup + ch.slam.active;
  const lockControllers = (ticks: number): void => {
    p.attackActive = 0;
    p.attackCooldown = ticks + 1;
  };
  const startSlam = (): void => {
    base.cancel();
    slamHit = [];
    xs.charge = -1;
    xs.charged = false;
    if (p.grounded) {
      xs.slam = 0;
      xs.plunge = false;
      lockControllers(ch!.slam.startup + ch!.slam.active + ch!.slam.recovery);
      cue('swing.heavy');
    } else {
      xs.plunging = true;
      xs.plunge = true;
      xs.slam = -1;
      plungeTicks = 0;
      lockControllers(ch!.plunge.maxTicks);
      cue('plunge');
      vfx('plunge');
    }
  };
  const impact = (): void => {
    // The slam lands: shake, the wave pair along the ground (only on solid ground under the feet).
    const f = feet();
    event({ kind: 'shake', trauma: xs.plunge ? 0.7 : 0.55 });
    cue('slam');
    vfx('slam');
    if (!p.grounded) return;
    cue('shockwave');
    for (const dir of [-1, 1] as const) xs.waves.push({ x: cx() + dir * 0.6, feet: f, dir, dist: 0, hit: slamHit, alive: true });
  };
  const tickWaves = (): void => {
    if (!ch) return;
    const w = ch.wave;
    for (const wv of xs.waves) {
      if (!wv.alive) continue;
      const step = w.speed * DT;
      wv.dist += step;
      wv.x += wv.dir * step;
      const tx = Math.floor(wv.x);
      const ty = Math.floor(wv.feet - 0.5);
      // It rolls along the ground: a wall or a drop ends it.
      if (wv.dist > w.reach || map.solid(tx, ty) || !map.solid(tx, Math.floor(wv.feet + 0.5))) {
        wv.alive = false;
        continue;
      }
      const b = pxBoxToTiles(wv.x, wv.feet, wv.dir, w.swing.box, box);
      strike(b, w.swing, 'side', wv.hit, 'melee');
    }
  };

  // ---- the Darts: the fan and the bounce
  const dx = ext.darts;
  const close = (): boolean => {
    const half = p.w / SUB / 2;
    const x0 = p.facing > 0 ? cx() + half : cx() - half - dx!.flickReach;
    const probe: TileBox = { x0, x1: x0 + dx!.flickReach, y0: feet() - p.h / SUB, y1: feet() };
    return hits.overlapping(probe, found).length > 0;
  };
  const throwDarts = (kind: SwingKind): void => {
    const d = dx!;
    throws++;
    const life = Math.round((d.range / d.speed) / DT);
    const baseA = kind === 'up' ? -90 : kind === 'down' ? 90 : 0;
    const ox = kind === 'side' ? p.facing * 0.5 : 0;
    const oy = kind === 'up' ? -1.7 : kind === 'down' ? -0.2 : -1.05;
    for (let i = 0; i < d.count; i++) {
      const a = ((baseA + (i - (d.count - 1) / 2) * d.spreadDeg) * Math.PI) / 180;
      const fx = kind === 'side' ? p.facing : 1;
      xs.darts.push({ x: cx() + ox, y: feet() + oy, vx: Math.cos(a) * d.speed * fx, vy: Math.sin(a) * d.speed, t: 0, life, down: kind === 'down', throwId: throws, alive: true });
    }
    cue('throw');
    vfx(`throw.${kind}`);
  };
  const bounce = (vy: number): void => {
    if (p.grounded) return;
    p.vy = Math.min(p.vy, -vy);
    p.jumping = false;
    p.airJumps = host.mods.airJumps;
    p.dashCharges = host.mods.dash ? 1 : 0;
    xs.bounce = 0;
    cue('bounce');
    vfx('bounce');
  };
  const tickDarts = (): void => {
    if (!dx) return;
    const swing = dx.dart;
    for (const d of xs.darts) {
      if (!d.alive) continue;
      d.x += d.vx * DT;
      d.y += d.vy * DT;
      if (++d.t >= d.life) {
        d.alive = false;
        continue;
      }
      const tile = map.get(Math.floor(d.x), Math.floor(d.y));
      const below = d.y - feet();
      const near = d.down && below >= 0 && below <= dx.bounceBelow && Math.abs(d.x - cx()) <= 1.5 && bouncedThrow !== d.throwId;
      if (tile === T.Spike && near) {
        bouncedThrow = d.throwId;
        bounce(Math.max(FEEL.pogoVy, dx.bounceVy));
        d.alive = false;
        continue;
      }
      if (map.solid(Math.floor(d.x), Math.floor(d.y))) {
        d.alive = false;
        cue('stick', d.x, d.y);
        vfx('stick', d.x, d.y, Math.sign(d.vx) || 1);
        continue;
      }
      const b: TileBox = { x0: d.x - 0.19, x1: d.x + 0.19, y0: d.y - 0.13, y1: d.y + 0.13 };
      const h = strike(b, swing, d.down ? 'down' : 'side', [], 'projectile', true);
      if (!h) continue;
      d.alive = false;
      if (near && h.pogo) {
        bouncedThrow = d.throwId;
        // On pogo surfaces every weapon bounces at least the base pogo (§3.4).
        bounce(h.surface ? Math.max(FEEL.pogoVy, dx.bounceVy) : dx.bounceVy);
      }
    }
    for (let i = xs.darts.length - 1; i >= 0; i--) if (!xs.darts[i]!.alive) xs.darts.splice(i, 1);
  };

  /** A swing the base just started: its cue, the darts' throw-or-flick, the charge check. */
  const started = (sw: SwingState): void => {
    if (dx && !(sw.kind !== 'up' && close())) {
      // No target within reach: darts (thrown at the end of startup) instead of the flick box.
      (sw as { def: SwingDef }).def = { ...sw.def, box: sw.kind === 'down' ? sw.def.box : ZERO_BOX, damage: sw.kind === 'down' ? sw.def.damage : 0 };
      (sw as { darts?: boolean }).darts = true;
      return;
    }
    if (dx) {
      cue('flick');
      return;
    }
    cue(sw.kind === 'side' ? `swing.${sw.index + 1}` : `swing.${sw.kind}`);
  };

  const rt: WeaponRuntime & { readonly state: BazaarWeaponState } = {
    def,
    state: s,
    pre(input: HeldInput, canAct) {
      const isHeld = input.attackHeld ?? false;
      held = isHeld ? held + 1 : 0;
      if (xs.bounce >= 0) xs.bounce++;
      if (xs.ardor >= 0) xs.ardor++;
      if (heals !== ardorHeals()) {
        heals = ardorHeals();
        xs.ardor = 0;
      }
      const quiet = { ...input, attackPressed: false };
      // The slam's own swing (the base is idle meanwhile); Nil is rooted.
      if (ch && xs.slam >= 0) {
        xs.slam++;
        if (xs.slam === ch.slam.startup) impact();
        if (xs.slam >= ch.slam.startup + ch.slam.active + ch.slam.recovery) xs.slam = -1;
        base.pre(quiet, false);
        return { ...quiet, left: false, right: false, jumpPressed: false };
      }
      if (ch && xs.plunging) {
        p.vy = ch.plunge.speed;
        p.vx = 0;
        base.pre(quiet, false);
        return { ...quiet, left: false, right: false, jumpPressed: false };
      }
      if (ch && xs.charge >= 0) {
        if (isHeld && canAct) {
          xs.charge = held;
          if (held === ch.ticks) {
            xs.charged = true;
            cue('charged');
            vfx('charged');
          }
          base.pre(quiet, false);
          return quiet;
        }
        const ready = xs.charged && canAct;
        xs.charge = -1;
        xs.charged = false;
        if (ready) {
          startSlam();
          base.pre(quiet, false);
          return { ...quiet, left: false, right: false };
        }
        // Released early (or interrupted): the swing plays from its start.
        return base.pre(canAct ? { ...input, attackPressed: true } : quiet, canAct);
      }
      const out = base.pre(input, canAct);
      const sw = s.swing;
      if (sw && sw.id !== lastSwing) {
        lastSwing = sw.id;
        started(sw);
      }
      // The Maul: a side swing still held as its startup ends becomes a charge (a pogo stays a pogo).
      if (ch && sw && sw.kind === 'side' && isHeld && sw.tick === sw.def.startup - 1) {
        base.cancel();
        xs.charge = held;
        xs.charged = false;
        cue('charge');
      }
      // The Darts: the fan leaves the hand as the startup ends.
      if (dx && sw && (sw as { darts?: boolean }).darts && sw.tick === sw.def.startup) throwDarts(sw.kind);
      return out;
    },
    pogoProbe() {
      return xs.plunging || xs.slam >= 0 ? false : base.pogoProbe();
    },
    onPogo() {
      base.onPogo();
    },
    post() {
      base.post();
      const sw = s.swing;
      if (ext.lungeIframes && sw?.def.lunge && sw.tick >= sw.def.startup && sw.tick < sw.def.startup + sw.def.active) {
        p.iframes = Math.max(p.iframes, ext.lungeIframes);
      }
      // After movement and the swing's own strike: the waves roll and the darts fly (a bounce holds to the tick's end).
      const fly = (): void => {
        tickWaves();
        tickDarts();
      };
      if (!ch) return fly();
      if (xs.plunging) {
        plungeTicks++;
        // The controller caps the fall at FEEL.maxFall: the rest of the plunge speed is moved here.
        if (!p.grounded && ch.plunge.speed > FEEL.maxFall) moveY(map, p, (ch.plunge.speed - FEEL.maxFall) * DT * SUB);
        strike(slamBox(), ch.slam, 'down', slamHit, 'melee');
        if (p.grounded || plungeTicks >= ch.plunge.maxTicks) {
          xs.plunging = false;
          xs.slam = ch.slam.startup - 1;
          lockControllers(ch.slam.active + ch.slam.recovery);
        }
      } else if (slamLive()) strike(slamBox(), ch.slam, 'side', slamHit, 'melee');
      fly();
    },
    activeBox() {
      if (ch && (xs.plunging || slamLive())) {
        const b = slamBox();
        return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
      }
      return base.activeBox();
    },
    cancel(keepBuffer = false) {
      base.cancel(keepBuffer);
      xs.charge = -1;
      xs.charged = false;
      xs.slam = -1;
      xs.plunging = false;
    },
  };
  return rt;
}

/**
 * The hooks a bazaar weapon carries: its `onHit` (Ardor), and `runtime`, the factory Request #7 asks `nil.ts` to use
 * instead of `createWeapon` when a weapon brings one.
 */
export interface BazaarHooks {
  onHit?(damage: number, ctx: BazaarHookContext): void;
  runtime(host: WeaponHost): WeaponRuntime & { readonly state: BazaarWeaponState };
}

export function bazaarHooks(ext: BazaarExt, onHit?: (damage: number, ctx: BazaarHookContext) => void): BazaarHooks {
  return { ...(onHit ? { onHit } : {}), runtime: (host) => createBazaarWeapon(host, ext) };
}
