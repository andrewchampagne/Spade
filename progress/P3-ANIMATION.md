# P3-ANIMATION: progress

Fluid animation, attack particles, Nil's visual upgrade and a new ♣ heavy (the user's ask, 2026-12-06). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on this branch.

The user's words (2026-12-06): "can you spend this time making the animations and design of the enemies, as well as the main character? i want more fluid animations, with time spent doing this. not too much where it looks goofy like 90s 16 bit game, but smooth attacks specifically. i want more cool particles on attacks as well. make it visually amazing. dont use more than one subagent at a time. also swap out the laser cannon thing to a tanky ranged heavy hitter, but super slow. finally give a visual upgrade to nil as well"

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | ANIMATION, part 1 (the user's ask). Branch **`claude/character-enemy-animations-particles-f464e6`** (worktree of the same name), fast-forwarded to **`preview/p3-combined` @ `dd2289b`** (the build the user plays: CLUBS + BAZAAR + PARTICLES + the weapon-visuals branch). Not merged anywhere, not pushed. |
| **Last completed** | **P3-AN-T05:** the **Mossback** (`mossback`, ♣ sentinel, L) replaces the Prism Sentinel: a moss-capped stone tortoise with a geode mortar in its shell; 90 HP, plods 0.45 tiles/s, plants 0.5 s to turn; a 1.25 s windup (shell tips back, the barrel rises, crystal light fills the bore) → a heavy shell (2 hearts) lobbed onto the ground under Nil, the landing marked for the flight; flat, floating shots under low roofs (≤ 9 tiles/s); a dud if Nil gets behind it. Art on the kit (64×48, 36 frames), a tumbling geode shell, `enemyVfx.ts` (charge, blast, mark, trail, impact, vent, dud, death), cues, 5C/6C/7C/9C, roster, 8 tests. |
| **Next task** | **P3-AN-T06:** re-animate the ♣ enemies on the kit (more frames, anticipation, follow-through) with attack particles, one at a time: Glowmite, Wisp, Lantern Monk, Candlewarden, Quartz Hulk, Lantern Revenant, Pip-Bearer. Start with the Quartz Hulk (`assets/clubs/grids/clubs-quartz-hulk.grid.ts`, the template the Mossback grid followed). Keep each clip's frame count × fps fitting its brain's stage ticks. |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5187 --strictPort` → `http://127.0.0.1:5187/?card=5C&skipShuffle` (Mossbacks: the plinth past the corridor, the west hall). Sheets: `npm run art:build`, `npm run art:sheet <sheet>`. Frame-exact snaps (git-ignored): `npx tsx artifacts/anim/moss.mts <url> <prefix> <x,y> <ticks> <shots>` (Phaser stepped 1/120 s per tick, so particle timing is true). |
| **Gotchas** | (1) Never stop 5173/5180/5188/5190 (the user plays on 5190). (2) At most **one** subagent at a time (the user), effort high. (3) Sim behaviour stays as is except the new heavy; the rest is view and art. (4) BAZAAR's `assets/bazaar/nilkit.ts` builds the Maul/Darts/Rapier Nil sheets from Nil's core frames: keep it building. (5) Deaths last 40 ticks (`ACTORS.deathTicks`): a death clip's frames ÷ fps must fit. (6) `DESIGN_BIBLE.md` §13.2 and `progress/P3-CLUBS.md` still name the Prism Sentinel (not ours to edit; the bible has no headroom): Request #1. |

## Tasks

- [x] **P3-AN-T01:** setup (progress file, port 5187)
- [x] **P3-AN-T02:** animation kit: easing, pose keyframes → N frames, an SDF painter (shaded parts, internal contours, rim light, selective outline, cleanup)
- [x] **P3-AN-T03:** Nil v2: a pose rig (bigger frame for reach, many more frames, eased smooth attacks that flow hit to hit), the sim's clip pickers, the view (a live scarf, the ember eye glow, richer afterimages), BAZAAR's weapon sheets still build
- [x] **P3-AN-T04:** the Edge's slash v2 (more frames, smoother arcs) and attack particles (blade-tip sparks, swing streaks, heavier hits, the third hit's finisher, pogo)
- [x] **P3-AN-T05:** the new heavy replaces the Prism Sentinel: a tanky, super slow ranged heavy hitter (brain, def, art, cues, VFX, levels, roster, tests)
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
| 2026-12-06 | The "laser cannon" (the Prism Sentinel) is gone; the ♣ sentinel is the **Mossback** (the user's ask): hp 90, L 44×30, knockback 0, threat 2.5 (the slot's), walk 0.45, turn plant 60 ticks, windup 150 / recoil 30 / venting 132 / cooldown 168, notice 72; shell 2 hearts (heavy), rise 3–4.5 tiles, ≤ 9 tiles/s (gravity scales down under low roofs), headroom 0.7 | `src/content/clubs/enemies/mossback.ts` MOSS |
| 2026-12-06 | Its muzzle comes from the sheet (`boreOf` in its grid): raised (-6, -35) px, at rest (1, -33); the charge light and motes ride the barrel up over the first 60% of the windup | `mossback.ts`, `clubs-mossback.grid.ts` |
| 2026-12-06 | Enemy attack effects live in `src/phaser/enemyVfx.ts` (registered by id; `SHOT_TRAILS` per projectile sprite, emitted by `ActorView`); flashes are hot shrinking discs, never a ring round a star (that reads as a crosshair) | `enemyVfx.ts`, `actorView.ts` |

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

## Requests (for Phase 4)

1. `DESIGN_BIBLE.md` §13.2 (the ♣ roster) and `progress/P3-CLUBS.md` name the Prism Sentinel: rename it the Mossback (a slow mortar tortoise; numbers in `mossback.ts` MOSS). The user asked for the swap (2026-12-06).
