# P3-ANIMATION: progress

Fluid animation, attack particles, Nil's visual upgrade and a new ♣ heavy (the user's ask, 2026-12-06). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on this branch.

The user's words (2026-12-06): "can you spend this time making the animations and design of the enemies, as well as the main character? i want more fluid animations, with time spent doing this. not too much where it looks goofy like 90s 16 bit game, but smooth attacks specifically. i want more cool particles on attacks as well. make it visually amazing. dont use more than one subagent at a time. also swap out the laser cannon thing to a tanky ranged heavy hitter, but super slow. finally give a visual upgrade to nil as well"

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | ANIMATION, part 1 (the user's ask). Branch **`claude/character-enemy-animations-particles-f464e6`** (its own worktree), based on **`preview/p3-combined` @ `dd2289b`**. Not merged anywhere, not pushed. |
| **Last completed** | **T08: the Sporeling** (the user: "add in one other basic enemy but with nice visual details"): a ♣ crawler toadstool that waddles at Nil and hops onto him (60-tick windup, a spore shock on landing, a punish splat), on the kit (28×24, 41 frames), its effects, cues, tests; rolls in ♣ crawler slots beside the Glowmite (a roster row). T06 all but the Revenant. Checks and `levels:check` 59/59 green. |
| **Next task** | Finish **T06: merge the Lantern Revenant.** Its subagent finished on branch **`worktree-agent-a0785f88e9dfc4b40`** @ **`6d4b780`** (checks green there; 128×84 frames, 117 frames, 15 clips; effects in `enemyFx/lanternRevenant.ts`). Review its strips (`scratchpad/rv/`), `git merge --no-ff` it here, `art:build` (no diff), checks, a snap, tick T06. Then **T07** (e2e; Handoff; ask the user before any merge into preview or main). |
| **In-flight state** | Only the Revenant branch (nothing uncommitted here). |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `SPADE_PORT=5187 npm run e2e`; dev on 5187 (`spade-anim`). Snaps (git-ignored): `npx tsx artifacts/anim/snap.mts "http://localhost:5187/?card=2C&seed=3&skipShuffle&fresh" <prefix> 10.7,17 <ticks> <shots> --track <id> --spawn <id>:6 --at "1:__SPADE__.god(true)"` (Nil in the pit; `--at "<t>:__SPADE__.killAll()"`; a hit: `__SC.d.sim.actors.hit(a, {...})`). Sheets: `npm run art:sheet <sheet>`. |
| **Gotchas** | (1) Never stop 5173/5180/5188/5190. (2) At most **one** subagent at a time (the user), effort high. (3) Sim behaviour stays; brains only gain presentational `vfx`/`light` emits. (4) Deaths last 40 ticks. (5) `actorView.ts` registers `enemy`, `enemy.lantern-monk`, `proj.lantern-monk-orb` after `enemyFx/`: override a death with `enemy.<id>.death`. (6) Lit puffs read as grey balls: thin smoke is `wisp()`. (7) Requests #1 and #2 stand. (8) Mote-shaped or haloed particles in a crowd read as little boxes: clouds are 1-px specks, a third haloed. |

## Tasks

- [x] **P3-AN-T01:** setup (progress file, port 5187)
- [x] **P3-AN-T02:** animation kit: easing, pose keyframes → N frames, an SDF painter (shaded parts, internal contours, rim light, selective outline, cleanup)
- [x] **P3-AN-T03:** Nil v2: a pose rig (bigger frame for reach, many more frames, eased smooth attacks that flow hit to hit), the sim's clip pickers, the view (a live scarf, the ember eye glow, richer afterimages), BAZAAR's weapon sheets still build
- [x] **P3-AN-T04:** the Edge's slash v2 (more frames, smoother arcs) and attack particles (blade-tip sparks, swing streaks, heavier hits, the third hit's finisher, pogo)
- [x] **P3-AN-T05:** the new heavy replaces the Prism Sentinel: a tanky, super slow ranged heavy hitter (brain, def, art, cues, VFX, levels, roster, tests)
- [ ] **P3-AN-T06:** every ♣ enemy re-animated on the kit (more frames, anticipation and follow-through) with attack particles: Glowmite, Wisp, Lantern Monk, Candlewarden, Quartz Hulk, Lantern Revenant, Pip-Bearer (all done but the Revenant, WIP on its branch; the stalactite gained effects)
- [x] **P3-AN-T08:** a new basic enemy with nice visual details (the user, 2026-12-06): the **Sporeling**, a ♣ crawler (brain, def, art, cues, VFX, roster, tests)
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
| 2026-12-06 | The "laser cannon" (the Prism Sentinel) is gone; the ♣ sentinel is the **Mossback** (the user's ask): hp 90, L 44×30, knockback 0, threat 2.5 (the slot's), walk 0.45, turn plant 60 ticks, windup 150 / recoil 30 / venting 132 / cooldown 168, notice 72; shell 2 hearts (heavy), rise 3–4.5 tiles, ≤ 9 tiles/s (gravity scales down under low roofs), headroom 0.7 | `src/content/clubs/enemies/mossback.ts` MOSS |
| 2026-12-06 | Its muzzle comes from the sheet (`boreOf` in its grid): raised (-6, -35) px, at rest (1, -33); the charge light and motes ride the barrel up over the first 60% of the windup | `mossback.ts`, `clubs-mossback.grid.ts` |
| 2026-12-06 | Enemy effects: one module per enemy in `src/phaser/enemyFx/` over a kit (ramps, `flash`, `converge`, `wisp`), registered by id; `enemyVfx.ts` merges their `TRAILS` (`SHOT_TRAILS`, emitted by `ActorView`). An enemy cue plays `cue.enemy.<id>.<cue>` when one is registered, aimed at Nil. Flashes are hot shrinking discs, never a ring round a star (a crosshair); thin smoke is `wisp` specks (lit puffs read as grey balls), puffs only for ground dust | `enemyFx/`, `enemyVfx.ts`, `vfx.ts` `cueVfx`, `LevelScene.ts` |
| 2026-12-06 | ♣ enemies re-animated on the kit (T06): every clip's frames ÷ fps fits its brain's stage (the windup's last frame lands before the release); brains gain only presentational `vfx`/`light` emits at art-matched points (no state, no RNG). The Monk's carry `dir` = facing × the stage's tick; `enemyFx/lanternMonk.ts` mirrors the lantern's place per frame from its grid's poses | the ♣ defs and grids |
| 2026-12-06 | The new basic enemy is the **Sporeling** (♣ crawler S, hp 20, threat 1, a 29th roster row beside the Glowmite: ♣ crawler slots roll either): walk 1.4, aware 6; within 4.5 tiles and level ±1.5, a 60-tick windup → a 54-tick hop toward Nil (≤ 4 tiles, never past its ledge) → a spore shock ±18 px for 6 ticks, 1 heart → a 60-tick splat → 192 cooldown; a windup hit cancels (96), a mid-hop hit spends the shock. The roster is framework data: touched on the user's direct ask; `level.test.ts` widened to match | `sporeling.ts` SPORELING, `roster.ts` |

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
| `src/content/clubs/enemies/mossback.ts`, `assets/clubs/grids/clubs-mossback.grid.ts`, `assets/clubs/grids/proj-clubs-mossback-shell.grid.ts` (+ atlases), `tests/clubs/mossback.test.ts` | new: the Mossback | T05 |
| `prismSentinel.ts`, `clubs-prism-sentinel.grid.ts`, `proj-clubs-prism-beam.grid.ts` (+ atlases), `tests/clubs/prismSentinel.test.ts` | deleted | T05 |
| `src/content/clubs/index.ts`, `src/content/roster.ts`, `src/content/clubs/cues.ts` | the Mossback registered (roster `sentinel` L), its cues replace the Prism's | T05 |
| `src/content/clubs/levels/5C.ts` (legend, comments), `6C.ts` / `7C.ts` / `9C.ts` (comments) | Mossback placements and wording (the sentinel slots roll it) | T05 |
| `src/phaser/enemyVfx.ts`, `src/phaser/actorView.ts` | new enemy VFX + shot trails; `SHOT_ATLAS` gains the shell | T05 |
| `src/phaser/enemyFx/` (new: `kit.ts`, a module per ♣ enemy and the stalactite), `src/phaser/enemyVfx.ts` (now their hub), `src/phaser/vfx.ts` (`cueVfx`), `src/phaser/LevelScene.ts` (enemy cue effects aimed at Nil) | the effects split per enemy; the enemy-cue hook | T06 |
| `assets/clubs/grids/clubs-{glowmite,wisp,lantern-monk,quartz-hulk,candlewarden}.grid.ts` (+ atlases); `src/content/clubs/enemies/{glowmite,wisp,lanternMonk,quartzHulk,candlewarden}.ts` | rewritten on the kit; the defs' clips and presentational emits | T06 |
| `src/content/clubs/enemies/sporeling.ts`, `assets/clubs/grids/clubs-sporeling.grid.ts` (+ atlas), `src/phaser/enemyFx/sporeling.ts`, `tests/clubs/sporeling.test.ts` | new: the Sporeling | T08 |
| `src/content/clubs/index.ts`, `src/content/clubs/cues.ts`, `src/content/roster.ts`, `src/phaser/enemyVfx.ts`, `tests/unit/level.test.ts` | it is registered, voiced, rolled (a ♣ crawler row) and its effects hubbed; two roll tests no longer assume one ♣ crawler | T08 |

## Requests (for Phase 4)

1. `DESIGN_BIBLE.md` §13.2 (the ♣ roster) and `progress/P3-CLUBS.md` name the Prism Sentinel: rename it the Mossback (a slow mortar tortoise; numbers in `mossback.ts` MOSS). The user asked for the swap (2026-12-06).
2. `DESIGN_BIBLE.md` §13.2 and the roster count ("28 suit enemies"): add the **Sporeling**, a second ♣ crawler (the user asked for a new basic enemy, 2026-12-06; numbers in `sporeling.ts` SPORELING).
