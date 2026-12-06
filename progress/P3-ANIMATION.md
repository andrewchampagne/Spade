# P3-ANIMATION: progress

Fluid animation, attack particles, Nil's visual upgrade and a new ♣ heavy (the user's ask, 2026-12-06). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on this branch.

The user's words (2026-12-06): "can you spend this time making the animations and design of the enemies, as well as the main character? i want more fluid animations, with time spent doing this. not too much where it looks goofy like 90s 16 bit game, but smooth attacks specifically. i want more cool particles on attacks as well. make it visually amazing. dont use more than one subagent at a time. also swap out the laser cannon thing to a tanky ranged heavy hitter, but super slow. finally give a visual upgrade to nil as well"

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | ANIMATION, part 1 (the user's ask). Branch **`claude/character-enemy-animations-particles-f464e6`** (worktree of the same name), fast-forwarded to **`preview/p3-combined` @ `dd2289b`** (the build the user plays: CLUBS + BAZAAR + PARTICLES + the weapon-visuals branch). Not merged anywhere, not pushed. |
| **Last completed** | **P3-AN-T04:** the Edge's slash v2 (13 frames, one per swing tick: the head sweeps in with the blade, the tail draws in; the third hit doubled by an inner echo) and swing particles from the arc's head (a spray of steel streaks, glitter, embers, light), the finisher's gilt sparks and kick, the up cut's skyward sparks, a pogo ring (`cue.pogo`). |
| **Next task** | **P3-AN-T05:** replace the Prism Sentinel (`src/content/clubs/enemies/prismSentinel.ts`, role `sentinel`) with a tanky, super slow ranged heavy hitter: brain, def, art, cues, VFX, 5C/6C/7C/9C placements, roster, tests. |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5187 --strictPort` → `http://127.0.0.1:5187/?card=4C&skipShuffle`. Sheets: `npm run art:build`, `npm run art:sheet <sheet>`. |
| **Gotchas** | (1) Never stop 5173/5180/5188/5190 (the user plays on 5190). (2) At most **one** subagent at a time (the user), effort high. (3) Sim behaviour stays as is except the new heavy; the rest is view and art. (4) BAZAAR's `assets/bazaar/nilkit.ts` builds the Maul/Darts/Rapier Nil sheets from Nil's core frames: keep it building. |

## Tasks

- [x] **P3-AN-T01:** setup (progress file, port 5187)
- [x] **P3-AN-T02:** animation kit: easing, pose keyframes → N frames, an SDF painter (shaded parts, internal contours, rim light, selective outline, cleanup)
- [x] **P3-AN-T03:** Nil v2: a pose rig (bigger frame for reach, many more frames, eased smooth attacks that flow hit to hit), the sim's clip pickers, the view (a live scarf, the ember eye glow, richer afterimages), BAZAAR's weapon sheets still build
- [x] **P3-AN-T04:** the Edge's slash v2 (more frames, smoother arcs) and attack particles (blade-tip sparks, swing streaks, heavier hits, the third hit's finisher, pogo)
- [ ] **P3-AN-T05:** the new heavy replaces the Prism Sentinel: a tanky, super slow ranged heavy hitter (brain, def, art, cues, VFX, levels, roster, tests)
- [ ] **P3-AN-T06:** every ♣ enemy re-animated on the kit (more frames, anticipation and follow-through) with attack particles: Glowmite, Wisp, Lantern Monk, Candlewarden, Quartz Hulk, Lantern Revenant, Pip-Bearer
- [ ] **P3-AN-T07:** look and play (sheets and in-level snaps), checks, e2e, Handoff

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-06 | Based on `preview/p3-combined` (the "laser cannon" is CLUBS' Prism Sentinel, which `main` lacks) | this branch |
| 2026-12-06 | Nil is painted from a pose rig (keyed, eased poses → SDF parts, 3 cloak steps, lit rim, ink outline), not typed grids: 48×60, the feet origin row 52 (the soles' outline row 51), hood ≤ 30 px | `nilRig.ts`, `nil.grid.ts` |
| 2026-12-06 | Attack clips 8 frames at swing ticks 0, 2, 4, 7, 11, 16, 22, 28 (startup 0: frame 0 is the cut); every other clip keeps its tick length (sim timing unchanged) | `tuning.ts` NIL_CLIPS, NIL_ATTACK_FRAMES |
| 2026-12-06 | BAZAAR's Nil sheets take 4 of the 8 (0, 2, 4, 6) and draw their weapons on bladeless frames (`nilBare`) | `assets/bazaar/nilkit.ts` |
| 2026-12-06 | The scarf's tails are view-only verlet chains over the cloak and behind the head (frozen in hit-stop; the knot glides across sub-steps); the eye glow is a 7×7 additive VFX | `src/phaser/nilView.ts` |
| 2026-12-06 | Slash arcs: one frame per swing tick 0–12 (REVEAL), particles shed per new tick from the arc's head (none in hit-stop, the Edge only: BAZAAR keeps its own) | `src/phaser/slashView.ts` |

## Touch points (for Phase 4's merge)

| File | Change | Task |
|---|---|---|
| `.claude/launch.json` | + `spade-anim` (5187) | T01 |
| `assets/core/animkit.ts` | new: easing, keyed poses, SDF painter | T02 |
| `src/content/core/nilRig.ts`, `assets/core/grids/nil.grid.ts` | new rig; the grid rewritten as its painter (+ `nilBare`) | T03 |
| `src/sim/tuning.ts`, `src/sim/level/nil.ts` | NIL_CLIPS counts, NIL_ATTACK_FRAMES; the pickers (attack by swing fraction, dash by ticks, climb per tile) | T03 |
| `src/phaser/nilView.ts`, `src/phaser/LevelScene.ts` | feet origin, scarf, eye glow, ghosts; passes hit-stop | T03 |
| `assets/bazaar/nilkit.ts`, `src/content/bazaar/weapons/weapons.view.ts` | PICK + bare frames; feet by `flipY` | T03 |
| `tests/unit/nil.test.ts` | 48×60, soles on the feet row, anchors | T03 |
| `src/phaser/slashView.ts`, `src/phaser/vfx.ts`, `src/phaser/LevelScene.ts` | slash v2 + swing particles (SlashView gets the Fx); `cue.pogo` | T04 |
