/**
 * A small harness for BAZAAR's weapon runtime (`src/content/bazaar/weapons/runtime.ts`): the same order of work as
 * `nil.ts` (weapon `pre` → the controller → weapon `post`), on a flat test room, with dummies and simple targets in
 * a hit registry. No hit-stop: everything counts in sim ticks. Pure.
 */
import { RngStreams } from '../../src/core/rng.ts';
import type { HitInfo, SimEvent, WeaponDef } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createWeapon, type WeaponRuntime } from '../../src/sim/level/combat.ts';
import { addDummy, tickDummies, type DummyState } from '../../src/sim/level/dummy.ts';
import { HitRegistry, type TileBox } from '../../src/sim/level/hits.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { BASE_MODS, createPlayer, NO_INPUT, stepPlayer, teleport, type PlayerInput, type PlayerState } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import type { RunState } from '../../src/schema/index.ts';
import type { BazaarHooks, BazaarWeaponState } from '../../src/content/bazaar/weapons/runtime.ts';

export type Input = Partial<PlayerInput> & { attackHeld?: boolean };

export interface Target {
  readonly uid: number;
  readonly hits: HitInfo[];
  hp: number;
}

export interface Rig {
  readonly p: PlayerState;
  readonly run: RunState;
  readonly hits: HitRegistry;
  readonly dummies: DummyState[];
  readonly events: SimEvent[];
  w: WeaponRuntime & { readonly state: BazaarWeaponState };
  tick: number;
  step(inp?: Input): void;
  /** Nil's centre x and feet (interior tiles). */
  at(): { x: number; feet: number };
  /** A dummy (a pogo surface) on the floor at interior column x. */
  dummy(x: number): DummyState;
  /** An enemy-like target: a box (interior tiles), pogo-able, not a surface; `shield` blocks unless the hit breaks shields. */
  target(box: TileBox, opts?: { shield?: boolean; hp?: number }): Target;
  cues(prefix: string): string[];
}

/** A room 40 wide, floor at interior row 20 (Nil stands on it at feet y = 20); `spikes` columns on row 19… no: on the floor. */
/** `pit`: columns open from the floor to the bottom. */
export function rig(def: WeaponDef, opts: { spikes?: number[]; wallAt?: number; pit?: [number, number]; run?: RunState } = {}): Rig {
  const W = 40;
  const rows = new Array<string>(26).fill('.'.repeat(W));
  if (opts.wallAt !== undefined) for (let r = 15; r < 20; r++) rows[r] = [...rows[r]!].map((c, i) => (i === opts.wallAt ? '#' : c)).join('');
  rows[20] = [...'#'.repeat(W)].map((c, i) => (opts.spikes?.includes(i) ? '^' : c)).join('');
  for (let r = 21; r < 26; r++) rows[r] = '#'.repeat(W);
  if (opts.pit) for (let r = 20; r < 25; r++) rows[r] = [...rows[r]!].map((c, i) => (i >= opts.pit![0] && i <= opts.pit![1] ? '.' : c)).join('');
  const level = buildLevel({ id: '2C', name: 'Weapon test', grid: rows, legend: {}, test: true }, parseCard('2C'));
  const run = opts.run ?? newRun(1, new RngStreams(1), {});
  run.weapon = def.id;
  const p = createPlayer(FRAME + 10, FRAME + 19);
  teleport(p, FRAME + 10.5, FRAME + 20);
  const hits = new HitRegistry();
  const dummies: DummyState[] = [];
  const events: SimEvent[] = [];
  const streams = new RngStreams(7);
  const r: Rig = {
    p, run, hits, dummies, events, tick: 0,
    w: null as unknown as Rig['w'],
    step(inp = {}) {
      r.tick++;
      const input: PlayerInput & { attackHeld?: boolean } = { ...NO_INPUT, ...inp };
      const out = r.w.pre(input, p.knock === 0 && p.dashTicks === 0);
      stepPlayer(p, out, { map: level.map, mods: BASE_MODS, pogoProbe: () => r.w.pogoProbe(), emit: (ev) => ev === 'pogo' && r.w.onPogo() });
      r.w.post();
      tickDummies(dummies);
    },
    at: () => ({ x: (p.x + p.w / 2) / SUB - FRAME, feet: (p.y + p.h) / SUB - FRAME }),
    dummy: (x) => addDummy(hits, dummies, FRAME + x, FRAME + 20),
    target(box, o = {}) {
      const t: Target = { uid: hits.uid(), hits: [], hp: o.hp ?? 1e6 };
      const b = { x0: box.x0 + FRAME, x1: box.x1 + FRAME, y0: box.y0 + FRAME, y1: box.y1 + FRAME };
      hits.add({
        uid: t.uid, box: () => b, pogo: true, hp: () => t.hp, maxHp: () => 1e6,
        onHit(hit) {
          t.hits.push(hit);
          if (o.shield && !hit.breaksShield) return { taken: 0, killed: false, blocked: true };
          t.hp -= hit.damage;
          return { taken: hit.damage, killed: false };
        },
      });
      return t;
    },
    cues: (prefix) => events.flatMap((e) => (e.kind === 'cue' && e.id.startsWith(prefix) ? [e.id] : [])),
  };
  const hooks = def.hooks as unknown as BazaarHooks | undefined;
  const host = { map: level.map, player: p, mods: BASE_MODS, run, hits, rng: streams.get('combat:2C'), def, tick: () => r.tick, event: (e: SimEvent) => void events.push(e) };
  // A weapon without BAZAAR's runtime (the Edge) runs the framework's, with an idle `ext`.
  r.w = (hooks?.runtime ? hooks.runtime(host) : createWeapon(host)) as Rig['w'];
  if (!hooks?.runtime) Object.assign(r.w.state, { ext: { charge: -1, charged: false, slam: -1, plunge: false, plunging: false, darts: [], waves: [], bounce: -1, ardor: -1 } });
  // Settle on the floor.
  for (let i = 0; i < 10; i++) r.step();
  events.length = 0;
  return r;
}
