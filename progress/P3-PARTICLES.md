# P3-PARTICLES: progress

Particles, screen juice and haptics (brief: `docs/phases/PHASE_3_PARTICLES.md`). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on `p3/particles`.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | PARTICLES, part 1 (the user's ask, 2026-12-04: "make the particles … exciting and entertaining … haptics and screen shaking/manipulation"; no subagents). Branch **`p3/particles`**, cut from `p2/slice` @ `3858be7` (Phase 2 has no `slice` tag yet), worktree `.claude/worktrees/phase-3-particles-159d6d`. |
| **Last completed** | **P3-PX-T05:** every effect re-juiced. Engine: spinning `coin` shape and `coins()` (pop, bounce, fly into Nil; each arrival twinkles and ticks the pad, ≤ 1 per 45 ms), `fx.zap` (jagged lightning), `juice.pulse` (dithered vignette in `post.ts`). Views (their `registerVfx` blocks only): enemy deaths (gibs, soul motes, light, rumble), the Monk's 6 cyan motes, orb embers, gold → coins, boss shatter (impact frame, confetti, shock), Valkyrie/Zeus/Ra/Achilles/sealed, urn, walls, arena, nest, seal drop. New ids: `shop.buy`, `fountain.gulp` (gold motes, §10), `chest.open` (coins), `glowbloom.lit`. Cues → effects (`cueVfx`): boss roar (split, ceiling dust, 4-pulse tremor), boss defeat (impact frame), tells (a pad tick), gate, flip, footsteps (run dust). From state: landings by fall speed, wall-slide grit, a last-heart heartbeat (vignette + lub-dub). |
| **Next task** | **P3-PX-T06 · look and play, the gate:** play `?card=4C` and a bright graybox with keyboard and the fake pad; tune anything that reads too loud or too faint (shake/kick sizes, flash alphas, particle counts; keep ≤ 1500 live); `SPADE_PORT=5189 npm run e2e`; the checks; brief §Gate ticks; final Handoff and a short "how it feels" note for the user. |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `lint`, `test` (256), `levels:check`. `npm run dev -- --port 5189 --strictPort` → `http://127.0.0.1:5189/?card=4C`; in the console `__SPADE__.vfx('seal.break.last', 3, -2)`. The hidden preview pane throttles to 1 fps: review with headless shots (snap tool or a Playwright script, 1280×720 = 2×). To catch 2-frame beats in a shot, slow them: patch `JUICE.fps = 4` on every `juice.ts` URL in `performance.getEntriesByType('resource')` (Vite adds `?t=` after HMR, so a bare import is another copy). |
| **Gotchas** | (1) Never stop 5173/5180/5190 (the user plays on 5190). (2) Phase 2's T16 fixes may still land on `p2/slice`: keep framework edits surgical. (3) Zoom stays 1 in play. (4) Write tool for multi-line files. |

## Tasks

- [x] **P3-PX-T01:** stream setup (brief, progress file, port 5189)
- [x] **P3-PX-T02:** particle engine v2 (ramps, streaks, bounce/settle, glow, flicker, flutter, shards, card confetti, smoke, light flashes, shockwaves, speed lines, gashes) + tests; Nil, combat and seal effects rebuilt
- [x] **P3-PX-T03:** screen juice (camera kicks, flash, post pass: impact frame, chromatic split, desaturate; settings, reduced motion, flash guard)
- [x] **P3-PX-T04:** haptics (rumble mixer, patterns) + the standard-gamepad bridge
- [x] **P3-PX-T05:** every core effect re-juiced, the unvisualised ids, movement juice from state
- [ ] **P3-PX-T06:** look and play: snaps (♣ dark, bright graybox), tuning, e2e; the gate

## Framework touch points (for Phase 4's merge)

| File | Change | Task |
|---|---|---|
| `.claude/launch.json` | + `spade-particles` (5189) | T01 |
| `src/phaser/LevelScene.ts` | `fx.solid` (live terrain), `fx.ground` (biome rock), `fx.target` (Nil's chest), `fx.drawLights`, `debugVfx()` | T02 |
| `src/debug/api.ts`, `src/main.ts` | optional `vfx(id, dx, dy, dir)` | T02 |
| `src/phaser/LevelScene.ts` | `juice` (a `Juice` on the main camera with the post pass; `fx.juice`), `shake` events → `juice.trauma`, `juice.update(dt)`; reads Reduced motion from the store | T03 |
| `src/main.ts` | `GamepadBridge` (context from `store.paused`/`overlay` and the mode) polled first in each tick; `rumble` attached to the pad, scaled, muted and updated in `render` | T04 |
| `src/phaser/LevelScene.ts` | `juice.rumbleSink = rumble` | T04 |
| `src/phaser/actorView.ts`, `boonView.ts`, `objectiveView.ts` | their `registerVfx` blocks rewritten (plus the vfx import line) | T05 |
| `src/phaser/LevelScene.ts` | `cue` events → `cueVfx`; a landing's `nil.dust` → `nil.land` by fall speed; `moveJuice()` (wall-slide grit, last-heart heartbeat from `store.hud`) | T05 |

## Requests (Phase 4 applies them)

| # | Need | Why | Priority | State |
|---|---|---|---|---|
| 2 | A **Rumble** setting (0–1, default 1) in `Settings` and the settings screen; `main.ts` then sets `rumble.scale` from it instead of Shake | Rumble rides the Shake slider until then | Medium | Open |
| 3 | Pad glyphs in prompts and menus (A/B/X/Y, LB/RB/LT) while `GamepadBridge.usingPad` | Prompts show keyboard keys to a pad player | Medium | Open |
| 4 | Table rumble for card handling (brief rule 5): a riffle purr, a soft tick per card drawn, through `rumble` (`src/core/haptics.ts`), from the table's own code | The table belongs to TABLE; rumble is muted there for now | Low | Open |
| 1 | Add PARTICLES to ARCHITECTURE §2.1 (ownership: the brief's §4), `docs/KICKOFFS.md` and Phase 4's merge order (first: its touch points are small and everyone's effects run through `vfx.ts`) | A ninth stream the user added | High | Open |

## Decisions

| Date | Decision |
|---|---|
| 2026-12-04 | Effects for moments the sim only cues (boss roar/defeat/tells, gates, the flip, footsteps) are mapped from `cue` ids in the view (`cueVfx`), so no sim change. The fountain's gulp uses gold motes (BIBLE §10). The heartbeat plays at exactly 1 heart, read from the HUD store. |
| 2026-12-04 | The impact frame is two-tone (bright pixels paper, the rest ink) rather than inverted: on our dark levels an inverted frame is a near-white full-screen flash, the two-tone one stays mostly dark (photosensitivity) and reads as a manga beat. Kicks move the camera against the blow, so struck things seem to fly with it. |
| 2026-12-04 | The user's "begin phase 3 … particles … haptics … screen shaking" becomes a ninth stream, **PARTICLES**, owning `vfx.ts`, `camera.ts` and new juice/haptics files. Branched from `p2/slice`'s head because `main` has no Phase 2 code and the `slice` tag does not exist yet; T17 (freeze, tag) stays Phase 2's. |

## Session log

| # | Date | Part | Summary |
|---|---|---|---|
| 1 | 2026-12-04 | Part 1 | Stream set up (T01). |
