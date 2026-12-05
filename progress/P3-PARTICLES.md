# P3-PARTICLES: progress

Particles, screen juice and haptics (brief: `docs/phases/PHASE_3_PARTICLES.md`). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on `p3/particles`.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | PARTICLES, part 1 (the user's ask, 2026-12-04: "make the particles … exciting and entertaining … haptics and screen shaking/manipulation"; no subagents). Branch **`p3/particles`**, cut from `p2/slice` @ `3858be7` (Phase 2 has no `slice` tag yet), worktree `.claude/worktrees/phase-3-particles-159d6d`. |
| **Last completed** | **P3-PX-T04:** haptics. `src/core/haptics.ts`: the `rumble` mixer over `dual-rumble` (strongest per motor wins, re-issued only on change, delayed steps for patterns, ≤ 5 s; muted at once when paused, at the table or hidden; scaled by Shake). `src/core/gamepad.ts`: a standard pad presses the keyboard's keys by context (level: stick/D-pad arrows, A Space, X J, B/RT K, Y F, LB/RB/LT Q/E/R, stick clicks potion, Start Esc, View Tab; table: A draw, X riffle, Y wash, B gather, RT hurry; menus: A Enter, B Esc), held keys keep their code across a context change, arrows auto-repeat, the last pad touched drives, rumble only while the pad is in use. Juice: `rumble(…, delay)`, trauma ≥ 0.3 rumbles. Checked in Edge with a scripted fake pad (move, jump, swing → rumble, Start pauses and stops the motors, B closes, keyboard use silences). |
| **Next task** | **P3-PX-T05 · every effect re-juiced:** `actorView` (enemy death: gibs, souls, kick; coins pop, bounce, home to Nil with a twinkle), `boonView` (Valkyrie, Zeus, Ra), `objectiveView` (urn, wall, arena, nest), boss roar/shatter (impact frame, rumble tremor); the unvisualised ids (`shop.buy`, `fountain.gulp`, `chest.open`, `glowbloom.lit`); movement juice from state in `LevelScene` (`nil.dust` → `nil.land` with the fall speed, wall-slide sparks, run dust, a last-heart heartbeat: vignette + lub-dub rumble). |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `lint`, `test` (252), `levels:check`. `npm run dev -- --port 5189 --strictPort` → `http://127.0.0.1:5189/?card=4C`; in the console `__SPADE__.vfx('seal.break.last', 3, -2)`. The hidden preview pane throttles to 1 fps: review with headless shots (snap tool or a Playwright script, 1280×720 = 2×). To catch 2-frame beats in a shot, slow them: `(await import('/src/phaser/juice.ts')).JUICE.fps = 4`. |
| **Gotchas** | (1) Never stop 5173/5180/5190 (the user plays on 5190). (2) Phase 2's T16 fixes may still land on `p2/slice`: keep framework edits surgical. (3) Zoom stays 1 in play. (4) Write tool for multi-line files. |

## Tasks

- [x] **P3-PX-T01:** stream setup (brief, progress file, port 5189)
- [x] **P3-PX-T02:** particle engine v2 (ramps, streaks, bounce/settle, glow, flicker, flutter, shards, card confetti, smoke, light flashes, shockwaves, speed lines, gashes) + tests; Nil, combat and seal effects rebuilt
- [x] **P3-PX-T03:** screen juice (camera kicks, flash, post pass: impact frame, chromatic split, desaturate; settings, reduced motion, flash guard)
- [x] **P3-PX-T04:** haptics (rumble mixer, patterns) + the standard-gamepad bridge
- [ ] **P3-PX-T05:** every core effect re-juiced, the unvisualised ids, movement juice from state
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
| 2026-12-04 | The impact frame is two-tone (bright pixels paper, the rest ink) rather than inverted: on our dark levels an inverted frame is a near-white full-screen flash, the two-tone one stays mostly dark (photosensitivity) and reads as a manga beat. Kicks move the camera against the blow, so struck things seem to fly with it. |
| 2026-12-04 | The user's "begin phase 3 … particles … haptics … screen shaking" becomes a ninth stream, **PARTICLES**, owning `vfx.ts`, `camera.ts` and new juice/haptics files. Branched from `p2/slice`'s head because `main` has no Phase 2 code and the `slice` tag does not exist yet; T17 (freeze, tag) stays Phase 2's. |

## Session log

| # | Date | Part | Summary |
|---|---|---|---|
| 1 | 2026-12-04 | Part 1 | Stream set up (T01). |
