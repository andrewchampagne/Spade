# P3-PARTICLES: progress

Particles, screen juice and haptics (brief: `docs/phases/PHASE_3_PARTICLES.md`). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on `p3/particles`.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | PARTICLES, part 1 (the user's ask, 2026-12-04: "make the particles … exciting and entertaining … haptics and screen shaking/manipulation"; no subagents). Branch **`p3/particles`**, cut from `p2/slice` @ `3858be7` (Phase 2 has no `slice` tag yet), worktree `.claude/worktrees/phase-3-particles-159d6d`. |
| **Last completed** | **P3-PX-T01:** stream set up: brief, this file, launch entry `spade-particles` (port 5189). |
| **Next task** | **P3-PX-T02 · particle engine v2** (`src/phaser/particles.ts` pure stepping + `vfx.ts` drawing; tests in `tests/particles/`). |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`. `npm run dev -- --port 5189 --strictPort` → `http://127.0.0.1:5189/?card=4C` (♣, dark) and `?card=JKL99` (the mechanics showcase). |
| **Gotchas** | (1) Never stop 5173/5180/5190 (the user plays on 5190). (2) Phase 2's T16 fixes may still land on `p2/slice`: keep framework edits surgical. (3) Zoom stays 1 in play. (4) Write tool for multi-line files. |

## Tasks

- [x] **P3-PX-T01:** stream setup (brief, progress file, port 5189)
- [ ] **P3-PX-T02:** particle engine v2 (ramps, streaks, bounce/settle, glow, flicker, flutter, shards, card confetti, smoke, light flashes, shockwaves, speed lines) + tests
- [ ] **P3-PX-T03:** screen juice (camera kicks, flash, post pass: impact frame, chromatic split, desaturate; settings, reduced motion, flash guard)
- [ ] **P3-PX-T04:** haptics (rumble mixer, patterns) + the standard-gamepad bridge
- [ ] **P3-PX-T05:** every core effect re-juiced, the unvisualised ids, movement juice from state
- [ ] **P3-PX-T06:** look and play: snaps (♣ dark, bright graybox), tuning, e2e; the gate

## Framework touch points (for Phase 4's merge)

| File | Change | Task |
|---|---|---|
| `.claude/launch.json` | + `spade-particles` (5189) | T01 |

## Requests (Phase 4 applies them)

| # | Need | Why | Priority | State |
|---|---|---|---|---|
| 1 | Add PARTICLES to ARCHITECTURE §2.1 (ownership: the brief's §4), `docs/KICKOFFS.md` and Phase 4's merge order (first: its touch points are small and everyone's effects run through `vfx.ts`) | A ninth stream the user added | High | Open |

## Decisions

| Date | Decision |
|---|---|
| 2026-12-04 | The user's "begin phase 3 … particles … haptics … screen shaking" becomes a ninth stream, **PARTICLES**, owning `vfx.ts`, `camera.ts` and new juice/haptics files. Branched from `p2/slice`'s head because `main` has no Phase 2 code and the `slice` tag does not exist yet; T17 (freeze, tag) stays Phase 2's. |

## Session log

| # | Date | Part | Summary |
|---|---|---|---|
| 1 | 2026-12-04 | Part 1 | Stream set up (T01). |
