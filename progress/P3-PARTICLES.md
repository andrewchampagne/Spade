# P3-PARTICLES: progress

Particles, screen juice and haptics (brief: `docs/phases/PHASE_3_PARTICLES.md`). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on `p3/particles`.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | PARTICLES, part 1, **complete** (the user's ask, 2026-12-04: "make the particles … exciting and entertaining … haptics and screen shaking/manipulation"; no subagents). Branch **`p3/particles`**, cut from `p2/slice` @ `3858be7`, worktree `.claude/worktrees/phase-3-particles-159d6d`. Not merged, not pushed. |
| **Last completed** | **P3-PX-T06 · the gate:** looked and played in Edge on `?card=4C` (♣, dark) and the 7H graybox (bright), with the keyboard and a scripted fake pad (the stick moves Nil, A jumps, X swings and the pad buzzes on hits, Start pauses and silences the motors, B closes the menu, the keyboard takes over). One fix: the impact frame now uses local contrast, so a bright biome stays mostly ink (Decisions). A 15-effect review sheet: `artifacts/particles/juice-sheet.png` (local, gitignored). e2e 5/5, the checks green. |
| **Next task** | None left in this stream: every brief deliverable and the §7 gate are ticked. The next step is **Phase 4's:** merge `p3/particles` into `p4/integrate` first (Request #1: its touch points are small, and every stream's effects run through `vfx.ts`), then apply Requests #2–#4. If the user asks for more juice before that, open part 2 here (T07+) from their words. |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `lint`, `test` (256), `levels:check` (59); `SPADE_PORT=5189 npm run e2e` (5; never edit files while it runs: Vite reloads the page under the test). `npm run dev -- --port 5189 --strictPort` → `http://127.0.0.1:5189/?card=4C`; in the console `__SPADE__.vfx('seal.break.last', 3, -2)`. The hidden preview pane throttles to 1 fps: review with headless shots (1280×720 = 2×). To catch 2-frame beats in a shot, patch `JUICE.fps = 4` on every `juice.ts` URL in `performance.getEntriesByType('resource')` (Vite adds `?t=` after HMR, so a bare import is another copy). |
| **Gotchas** | (1) Never stop 5173/5180/5190 (the user plays on 5190). (2) Phase 2's T16 fixes may still land on `p2/slice`: framework edits here are surgical (the touch-points table) so the merge stays easy. (3) Zoom stays 1 in play. (4) Write tool for multi-line files. |

## Tasks

- [x] **P3-PX-T01:** stream setup (brief, progress file, port 5189)
- [x] **P3-PX-T02:** particle engine v2 (ramps, streaks, bounce/settle, glow, flicker, flutter, shards, card confetti, smoke, light flashes, shockwaves, speed lines, gashes) + tests; Nil, combat and seal effects rebuilt
- [x] **P3-PX-T03:** screen juice (camera kicks, flash, post pass: impact frame, chromatic split, desaturate; settings, reduced motion, flash guard)
- [x] **P3-PX-T04:** haptics (rumble mixer, patterns) + the standard-gamepad bridge
- [x] **P3-PX-T05:** every core effect re-juiced, the unvisualised ids, movement juice from state
- [x] **P3-PX-T06:** look and play: snaps (♣ dark, bright graybox), tuning, e2e; the gate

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
| 2026-12-04 | The impact frame turns a pixel paper only when it is bright (> 0.42) **and** brighter than the mean of 8 taps 5 px around it by 0.08 (local contrast). A fixed threshold turned a bright biome's sky all paper, a near-white frame; now the frame is mostly ink on every biome (found in T06's bright-graybox review). |
| 2026-12-04 | Effects for moments the sim only cues (boss roar/defeat/tells, gates, the flip, footsteps) are mapped from `cue` ids in the view (`cueVfx`), so no sim change. The fountain's gulp uses gold motes (BIBLE §10). The heartbeat plays at exactly 1 heart, read from the HUD store. |
| 2026-12-04 | The impact frame is two-tone (bright pixels paper, the rest ink) rather than inverted: on our dark levels an inverted frame is a near-white full-screen flash, the two-tone one stays mostly dark (photosensitivity) and reads as a manga beat. Kicks move the camera against the blow, so struck things seem to fly with it. |
| 2026-12-04 | The user's "begin phase 3 … particles … haptics … screen shaking" becomes a ninth stream, **PARTICLES**, owning `vfx.ts`, `camera.ts` and new juice/haptics files. Branched from `p2/slice`'s head because `main` has no Phase 2 code and the `slice` tag does not exist yet; T17 (freeze, tag) stays Phase 2's. |

## Session log

| # | Date | Part | Summary |
|---|---|---|---|
| 1 | 2026-12-04 | Part 1 | Stream set up (T01); particle engine v2 (T02); screen juice (T03); haptics and the pad bridge (T04); every effect re-juiced (T05); look and play, the gate (T06). No subagents (the user). |
