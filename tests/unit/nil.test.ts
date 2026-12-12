import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { BoonId, SimEvent } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { BASE_MODS, createPlayer, NO_INPUT, stepPlayer, touchesHazard, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { T, TileMap } from '../../src/sim/platformer/tilemap.ts';
import { newRun } from '../../src/sim/run.ts';
import nilSheet from '../../assets/core/grids/nil.grid.ts';
import { NIL_FRAME, nilAnchors } from '../../src/content/core/nilRig.ts';
import { FEEL, NIL, NIL_CLIPS } from '../../src/sim/tuning.ts';

const reg = createRegistry([core]);

/** A 2♣-sized test room (11×17 interior): a floor at row 10 with `pit` (3 glyphs) cut into it at columns 5–7. */
function room(pit = '###'): string[] {
  const rows = new Array<string>(17).fill('...........');
  rows[10] = `#####${pit}###`;
  for (let r = 11; r < 17; r++) rows[r] = '###########';
  return rows;
}

function makeSim(grid: string[], boons: BoonId[] = []): { sim: LevelSim; run: ReturnType<typeof newRun>; events: SimEvent[] } {
  const level = buildLevel({ id: '2C', name: 'Nil test', grid, legend: {}, test: true }, parseCard('2C'));
  const run = newRun(1, new RngStreams(1), { boons });
  const sim = createLevelSim(level, run, reg, 1);
  const events: SimEvent[] = [];
  const step = sim.step.bind(sim);
  sim.step = (inp) => {
    step(inp);
    events.push(...sim.drainEvents());
  };
  return { sim, run, events };
}

const input = (p: Partial<PlayerInput> = {}): PlayerInput => ({ ...NO_INPUT, ...p });
const centreX = (sim: LevelSim): number => (sim.state.player.x + sim.state.player.w / 2) / SUB;

function land(sim: LevelSim): void {
  for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) sim.step(NO_INPUT);
  expect(sim.state.nil.phase).toBe('play');
}

describe('Nil: the drop-in (DESIGN_BIBLE §2.1)', () => {
  it('forms from card dust, frozen and without control, then falls to the spawn floor and plays', () => {
    const { sim, events } = makeSim(room());
    const y0 = sim.state.player.y;
    for (let t = 0; t < NIL.dropInFormTicks; t++) sim.step(input({ right: true }));
    expect(sim.state.player.y).toBe(y0);
    expect(sim.state.nil.clip).toBe('dropin');
    expect(events.some((e) => e.kind === 'cue' && e.id === 'player.dropin')).toBe(true);
    land(sim);
    expect(sim.state.player.grounded).toBe(true);
    expect((sim.state.player.y + sim.state.player.h) / SUB).toBe(sim.level.spawn.y);
  });
});

describe('Nil: hurt, i-frames, knockback, hit-stop (DESIGN_BIBLE §3.3)', () => {
  it('takes a heart, flies away from the hit, blinks 1 s, and freezes the sim 10 ticks', () => {
    const { sim, run } = makeSim(room());
    land(sim);
    const x = centreX(sim);
    expect(sim.hurt(1, x - 1)).toBe(true);
    expect(run.hearts).toBe(9);
    expect(sim.state.player.vx).toBeGreaterThan(0);
    expect(sim.state.nil.clip === 'hurt' || sim.state.player.knock > 0).toBe(true);
    // Hit-stop: ticks are skipped, nothing moves.
    const tick = sim.state.tick;
    const px = sim.state.player.x;
    for (let i = 0; i < FEEL.hitStopHurt; i++) sim.step(NO_INPUT);
    expect(sim.state.tick).toBe(tick);
    expect(sim.state.player.x).toBe(px);
    // I-frames: a second hit inside 1 s does nothing.
    expect(sim.hurt(1, x - 1)).toBe(false);
    expect(run.hearts).toBe(9);
    for (let i = 0; i < FEEL.iframesTicks; i++) sim.step(NO_INPUT);
    expect(sim.hurt(2, x + 3)).toBe(true);
    expect(run.hearts).toBe(7);
    expect(run.stats.heartsLost).toBe(3);
  });

  it('delivers a jump pressed during hit-stop on the first tick after it', () => {
    const { sim } = makeSim(room());
    land(sim);
    sim.hurt(1, centreX(sim) - 1);
    expect(sim.state.hitstop).toBe(FEEL.hitStopHurt);
    for (let i = 0; i < FEEL.hitStopHurt; i++) sim.step(input({ jumpPressed: i === 3, jumpHeld: i >= 3 }));
    expect(sim.state.hitstop).toBe(0);
    expect(sim.state.player.buffer).toBe(0);
    sim.step(input({ jumpHeld: true }));
    expect(sim.state.player.buffer).toBe(FEEL.bufferTicks);
    sim.hurt(1, centreX(sim) - 1); // inside i-frames: ignored, no new hit-stop
    expect(sim.state.hitstop).toBe(0);
  });
});

describe('Nil: hazards and the last safe ground (DESIGN_BIBLE §3.3)', () => {
  for (const [name, pit] of [['spikes', '^^^'], ['liquid', '~~~']] as const) {
    it(`${name}: 1 heart, a 0.35 s fade, then back on safe ground ≥ 1 tile from the hazard`, () => {
      const { sim, run, events } = makeSim(room(pit));
      land(sim);
      let t = 0;
      while (sim.state.nil.phase === 'play' && t++ < 600) sim.step(input({ right: true }));
      expect(sim.state.nil.phase).toBe('respawn');
      expect(run.hearts).toBe(9);
      for (let i = 0; i < FEEL.hitStopHurt + NIL.hazardFade && sim.state.nil.phase === 'respawn'; i++) sim.step(NO_INPUT);
      expect(sim.state.nil.phase).toBe('play');
      const p = sim.state.player;
      expect(p.grounded).toBe(true);
      expect(touchesHazard(sim.level.map, p)).toBe(false);
      // The pit starts at interior column 5 (full grid 7): the body's right edge stays a tile clear of it.
      expect((p.x + p.w) / SUB).toBeLessThanOrEqual(6);
      expect(p.iframes).toBeGreaterThan(0);
      expect(events.some((e) => e.kind === 'vfx' && e.id === 'nil.respawn')).toBe(true);
    });
  }

  it('respawns without a heart while invulnerable', () => {
    const { sim, run } = makeSim(room('^^^'));
    land(sim);
    sim.setGod(true);
    let t = 0;
    while (sim.state.nil.phase === 'play' && t++ < 600) sim.step(input({ right: true }));
    expect(sim.state.nil.phase).toBe('respawn');
    expect(run.hearts).toBe(10);
  });
});

describe('Nil: death and Death Defiance (DESIGN_BIBLE §3.3, §9.2)', () => {
  it('at 0 hearts Nil shatters and the level reports dead', () => {
    const { sim, run, events } = makeSim(room());
    land(sim);
    run.hearts = 1;
    sim.hurt(1, 0);
    expect(run.hearts).toBe(0);
    expect(sim.state.nil.phase).toBe('dead');
    for (let i = 0; i < FEEL.hitStopHurt + NIL.deathTicks + 5 && !sim.result; i++) sim.step(input({ right: true, jumpPressed: true }));
    expect(sim.result).toBe('dead');
    expect(events.some((e) => e.kind === 'cue' && e.id === 'player.death')).toBe(true);
    expect(events.some((e) => e.kind === 'vfx' && e.id === 'nil.shatter')).toBe(true);
  });

  it('a held Death Defiance revives at 3 hearts with 2 s of invulnerability', () => {
    const { sim, run } = makeSim(room());
    land(sim);
    run.hearts = 1;
    run.deathDefiance = true;
    sim.hurt(1, 0);
    expect(run.hearts).toBe(NIL.defyHearts);
    expect(run.deathDefiance).toBe(false);
    expect(sim.state.nil.phase).toBe('play');
    expect(sim.state.nil.invuln).toBe(NIL.defyTicks);
    expect(sim.hurt(1, 0)).toBe(false);
  });

  it('the Invincibility Potion (key 1) gives 5 s of invulnerability and plays the drink clip', () => {
    const { sim, run } = makeSim(room());
    land(sim);
    run.potions = 1;
    sim.step(input({ potion: 1 }));
    expect(run.potions).toBe(0);
    expect(sim.state.nil.clip).toBe('drink');
    expect(sim.hurt(1, 0)).toBe(false);
    for (let i = 0; i < NIL.potionTicks; i++) sim.step(NO_INPUT);
    expect(sim.hurt(1, 0)).toBe(true);
  });
});

describe('Nil: boon gating (DESIGN_BIBLE §8.2)', () => {
  function airJump(boons: BoonId[]): number {
    const { sim } = makeSim(room(), boons);
    land(sim);
    for (let t = 0; t < 20; t++) sim.step(input({ jumpPressed: t === 0, jumpHeld: true }));
    sim.step(input({ jumpPressed: true, jumpHeld: true }));
    return sim.state.player.vy;
  }

  it('the double jump is everyone\'s (the user, 2026-12-11), once per airtime; Iris only adds her aura', () => {
    expect(airJump([])).toBeLessThan(-15);
    expect(airJump(['iris'])).toBeLessThan(-15);
    // A third press in the same airtime does nothing.
    const { sim } = makeSim(room());
    land(sim);
    for (let t = 0; t < 20; t++) sim.step(input({ jumpPressed: t === 0, jumpHeld: true }));
    sim.step(input({ jumpPressed: true, jumpHeld: true }));
    for (let t = 0; t < 20; t++) sim.step(input({ jumpHeld: true }));
    const vy = sim.state.player.vy;
    sim.step(input({ jumpPressed: true, jumpHeld: true }));
    expect(sim.state.player.vy).toBeGreaterThan(vy - 1);
  });

  it('the dash is everyone\'s (2026-12-05): 6.5 tiles, gravity off, once per airtime', () => {
    const { sim } = makeSim(room());
    land(sim);
    // Run to the far left wall, then dash right along the floor.
    for (let t = 0; t < 60; t++) sim.step(input({ left: true }));
    const x0 = centreX(sim);
    sim.step(input({ dashPressed: true, right: true }));
    expect(sim.state.player.dashTicks).toBeGreaterThan(0);
    for (let t = 0; t < FEEL.dashTicks; t++) sim.step(NO_INPUT);
    expect(centreX(sim) - x0).toBeGreaterThan(6);
    expect(sim.state.nil.clip).not.toBe('dash');
  });
});

describe('Nil: clips (DESIGN_BIBLE §2.1)', () => {
  it('idles, runs, rises, falls and slashes through the chain', () => {
    const { sim } = makeSim(room());
    land(sim);
    for (let t = 0; t < 30; t++) sim.step(NO_INPUT);
    expect(sim.state.nil.clip).toBe('idle');
    sim.step(input({ right: true }));
    sim.step(input({ right: true }));
    expect(sim.state.nil.clip).toBe('run');
    for (let t = 0; t < 40; t++) sim.step(input({ left: true }));
    sim.step(input({ jumpPressed: true, jumpHeld: true }));
    sim.step(input({ jumpHeld: true }));
    expect(sim.state.nil.clip).toBe('rise');
    for (let t = 0; t < 80; t++) sim.step(input({ jumpHeld: false }));
    const clips: string[] = [];
    for (let t = 0; t < 140; t++) {
      sim.step(input({ attackPressed: t % 35 === 0 }));
      if (!clips.includes(sim.state.nil.clip)) clips.push(sim.state.nil.clip);
    }
    expect(clips).toEqual(expect.arrayContaining(['side1', 'side2', 'side3']));
  });

  it('is deterministic through hazards, hurt and respawn', () => {
    const play = (): number => {
      const { sim } = makeSim(room('^^^'), ['iris', 'fujin']);
      for (let t = 0; t < 900; t++) {
        if (t === 300) sim.hurt(1, 4);
        sim.step(input({ right: t % 240 < 160, jumpPressed: t % 70 === 0, jumpHeld: t % 70 < 25, dashPressed: t % 150 === 5, attackPressed: t % 50 === 9 }));
      }
      return sim.hash();
    };
    expect(play()).toBe(play());
  });
});

describe('Nil: corner correction and drop-through (DESIGN_BIBLE §3.1)', () => {
  /** A ceiling slab at row 13 with a 1-tile hole at column 12; floor at row 16. */
  function ceiling(): TileMap {
    const m = new TileMap(30, 20);
    for (let x = 0; x < 30; x++) {
      if (x !== 12) m.set(x, 13, T.Solid);
      for (let y = 16; y < 20; y++) m.set(x, y, T.Solid);
    }
    return m;
  }
  const jumpUnder = (centreX: number): number => {
    const map = ceiling();
    const p = createPlayer(centreX, 16);
    const env = { map, mods: BASE_MODS };
    for (let t = 0; t < 30; t++) stepPlayer(p, NO_INPUT, env);
    let top = 99;
    for (let t = 0; t < 60; t++) {
      stepPlayer(p, input({ jumpPressed: t === 0, jumpHeld: true }), env);
      top = Math.min(top, (p.y + p.h) / SUB);
    }
    return top;
  };

  it('a jump clipping a ceiling edge by ≤ 0.3 tiles slides through the hole; a bigger overlap bonks', () => {
    expect(jumpUnder(12.85)).toBeLessThan(13); // overlaps the slab by 0.19 tiles: nudged through
    expect(jumpUnder(13.2)).toBeGreaterThan(15); // overlaps by 0.55: bonks
  });

  it('S + Space drops through a one-way platform; Space alone jumps', () => {
    const rows = new Array<string>(17).fill('...........');
    rows[6] = '===========';
    for (let r = 12; r < 17; r++) rows[r] = '###########';
    for (const down of [true, false]) {
      const { sim } = makeSim(rows);
      land(sim);
      const feet0 = (sim.state.player.y + sim.state.player.h) / SUB;
      sim.step(input({ down, jumpPressed: true, jumpHeld: true }));
      for (let t = 0; t < 30; t++) sim.step(input({ down }));
      const feet = (sim.state.player.y + sim.state.player.h) / SUB;
      if (down) expect(feet).toBeGreaterThan(feet0 + 1);
      else expect(feet).toBeLessThan(feet0);
    }
  });
});

describe("Nil's sheet (DESIGN_BIBLE §2.1, §1.3)", () => {
  it('has every clip the sim plays, with matching frame counts, 48×60, within 16 colours', () => {
    // P3-AN-T03: 48×60 (the feet on row 52) so the longer swings and the down swing's blade fit.
    expect(nilSheet.frameW).toBe(48);
    expect(nilSheet.frameH).toBe(60);
    for (const [clip, spec] of Object.entries(NIL_CLIPS)) expect(nilSheet.clips[clip]?.length, clip).toBe(spec.frames);
    const used = new Set<string>();
    for (const frames of Object.values(nilSheet.clips))
      for (const rows of frames) {
        expect(rows.length).toBe(60);
        for (const row of rows) {
          expect(row.length).toBe(48);
          for (const ch of row) if (ch !== '0') used.add(nilSheet.palette[parseInt(ch, 36)]!);
        }
      }
    expect(used.size).toBeLessThanOrEqual(16);
    // Standing still, the hood tip stays ≤ 30 px above the feet (2-tile corridors).
    const idle = nilSheet.clips['idle']![0]!;
    expect(NIL_FRAME.feet - idle.findIndex((r) => /[^0]/.test(r))).toBeLessThanOrEqual(30);
    // The soles stand on the feet row (the view's origin), never below it when standing.
    const lowest = idle.length - 1 - [...idle].reverse().findIndex((r) => /[^0]/.test(r));
    expect(lowest).toBe(NIL_FRAME.feet - 1);
  });

  it('has anchors (scarf knot, ember eye) for every frame, inside the frame', () => {
    const anchors = nilAnchors();
    for (const [clip, spec] of Object.entries(NIL_CLIPS)) {
      expect(anchors[clip]?.length, clip).toBe(spec.frames);
      for (const a of anchors[clip]!) {
        for (const [x, y] of [a.knot, a.eye]) {
          expect(Math.abs(x)).toBeLessThan(NIL_FRAME.w / 2);
          expect(y).toBeGreaterThan(-NIL_FRAME.feet);
          expect(y).toBeLessThan(NIL_FRAME.h - NIL_FRAME.feet);
        }
      }
    }
  });
});
