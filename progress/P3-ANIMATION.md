# P3-ANIMATION: progress

Fluid animation, attack particles, Nil's visual upgrade and a new ♣ heavy (the user's ask, 2026-12-06). **Start every session at the Handoff.** The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB), commit on this branch.

The user's words (2026-12-06): "can you spend this time making the animations and design of the enemies, as well as the main character? i want more fluid animations, with time spent doing this. not too much where it looks goofy like 90s 16 bit game, but smooth attacks specifically. i want more cool particles on attacks as well. make it visually amazing. dont use more than one subagent at a time. also swap out the laser cannon thing to a tanky ranged heavy hitter, but super slow. finally give a visual upgrade to nil as well"

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Stream / part** | ANIMATION, part 1 (the user's ask). Branch **`claude/character-enemy-animations-particles-f464e6`** (worktree of the same name), fast-forwarded to **`preview/p3-combined` @ `dd2289b`** (the build the user plays: CLUBS + BAZAAR + PARTICLES + the weapon-visuals branch). Not merged anywhere, not pushed. |
| **Last completed** | **P3-AN-T01:** setup (this file, dev port 5187). |
| **Next task** | **P3-AN-T02:** the animation kit `assets/core/animkit.ts` (easing, pose tweening, an SDF painter: shaded parts, contours, rim, outline). |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5187 --strictPort` → `http://127.0.0.1:5187/?card=4C&skipShuffle`. Sheets: `npm run art:build`, `npm run art:sheet <sheet>`. |
| **Gotchas** | (1) Never stop 5173/5180/5188/5190 (the user plays on 5190). (2) At most **one** subagent at a time (the user), effort high. (3) Sim behaviour stays as is except the new heavy; the rest is view and art. (4) BAZAAR's `assets/bazaar/nilkit.ts` builds the Maul/Darts/Rapier Nil sheets from Nil's core frames: keep it building. |

## Tasks

- [x] **P3-AN-T01:** setup (progress file, port 5187)
- [ ] **P3-AN-T02:** animation kit: easing, pose keyframes → N frames, an SDF painter (shaded parts, internal contours, rim light, selective outline, cleanup)
- [ ] **P3-AN-T03:** Nil v2: a pose rig (bigger frame for reach, many more frames, eased smooth attacks that flow hit to hit), the sim's clip pickers, the view (a live scarf, the ember eye glow, richer afterimages), BAZAAR's weapon sheets still build
- [ ] **P3-AN-T04:** the Edge's slash v2 (more frames, smoother arcs) and attack particles (blade-tip sparks, swing streaks, heavier hits, the third hit's finisher, pogo)
- [ ] **P3-AN-T05:** the new heavy replaces the Prism Sentinel: a tanky, super slow ranged heavy hitter (brain, def, art, cues, VFX, levels, roster, tests)
- [ ] **P3-AN-T06:** every ♣ enemy re-animated on the kit (more frames, anticipation and follow-through) with attack particles: Glowmite, Wisp, Lantern Monk, Candlewarden, Quartz Hulk, Lantern Revenant, Pip-Bearer
- [ ] **P3-AN-T07:** look and play (sheets and in-level snaps), checks, e2e, Handoff

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-06 | Based on `preview/p3-combined` (the "laser cannon" is CLUBS' Prism Sentinel, which `main` lacks) | this branch |

## Touch points (for Phase 4's merge)

| File | Change | Task |
|---|---|---|
| `.claude/launch.json` | + `spade-anim` (5187) | T01 |
