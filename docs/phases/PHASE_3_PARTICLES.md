# Phase 3 · PARTICLES: particles, screen juice and haptics (the brief)

**A ninth stream, added by the user (2026-12-04):** "begin phase 3. try not to do any subagents. make the particles are exciting and entertaining, and you can use haptics and screen shaking/manipulation to make things look cooler". One session at a time, **no subagents** (the user). Progress file: `progress/P3-PARTICLES.md` (start at its Handoff).

## 1. Goal
Every action in a level looks and feels great: particles with weight, heat and light; camera kicks and shake; brief screen effects on the big beats; controller rumble that matches what you see and hear. Fun first (BIBLE §1.2 rule 6, "Juice every action"), inside the 16-bit discipline (BIBLE §1.3): whole-pixel particles in palette colours, additive glow allowed, **zoom 1 in play**, no mixels.

## 2. Read list (§s only)
- `CLAUDE.md`, your Handoff, this brief.
- DESIGN_BIBLE §1.2, §1.3, **§3.2** (camera, shake), **§3.3** (the feedback table: hit-stop, trauma, flash, the 1-px chromatic split), §12.2–§12.5 (each biome's particles), §13.6 (the Monk's death), §17.3 (settings: shake, reduced motion).
- ARCHITECTURE §2.2 (frozen contracts), §4.2 (sim ↔ view, `SimEvent`), §7.3 (depths: VFX 110).
- Skills: `spade-pixel-art` (VFX), `platformer-feel` (hit feel, camera, view pitfalls), `spade-playtest`.

## 3. What Phase 2 provides
- `src/phaser/vfx.ts`: `Fx` (burst, card, star, ring) and the id registry (`registerVfx`, `playVfx`, family fallback). Effects are registered next to their views (`actorView`, `boonView`, `objectiveView`).
- Sim events the view already gets: `vfx` (id, x, y, dir), `shake` (trauma), `hitstop`, `glint`, `light`, `cue`. `CameraRig` (trauma shake), Nil's hurt flash, chromatic split and dash afterimages.
- No gamepad input and no haptics.

## 4. Owned files and port
- **New:** `src/phaser/particles.ts`, `src/phaser/juice.ts`, `src/phaser/post.ts`, `src/core/haptics.ts`, `src/core/gamepad.ts`, `tests/particles/`, `progress/P3-PARTICLES.md`, this brief.
- **Owned framework files** (no other stream edits them): `src/phaser/vfx.ts` (its API stays backward compatible: new methods are additive) and `src/phaser/camera.ts`.
- **Touch points** (small, surgical, listed in the progress file for Phase 4): `LevelScene.ts` (wiring), the `registerVfx` blocks of `actorView.ts`, `boonView.ts`, `objectiveView.ts`, `main.ts` (gamepad and rumble boot). Settings are read from the UI store, as `boonView.ts` does.
- **Never:** `src/sim/**`, `src/schema/**`, `src/content/**`, `src/ui/**`, `src/audio/**`. Reach other packs' effects by id; streams override yours by registering the same id.
- Dev port **5189** (`.claude/launch.json` entry `spade-particles`).

## 5. Deliverables
- [x] **Particle engine v2:** pooled; colour ramps over life; motion streaks; terrain bounce and settle; additive glow; flicker; flutter; tumbling shards; card confetti; dithered smoke; light flashes in the darkness; shockwaves; speed lines
- [x] **Screen juice:** camera kicks (a spring, whole pixels) on top of trauma shake; screen flash; a post pass (impact frame, chromatic split, desaturate); scaled by the Shake setting; reduced motion and a flash-rate guard
- [x] **Haptics:** a rumble mixer on the Gamepad API (`dual-rumble`), a pattern per moment; a standard-gamepad bridge so a controller plays levels, the table and the menus
- [x] **Every core effect re-juiced:** hits, crits, clangs, kills, pogo, dash, double jump, landings, hurt, death, respawn, seals, the last seal and the exit, gold, boons, breakables, arenas, nests, boss roar and shatter, and the unvisualised ids (`shop.buy`, `fountain.gulp`, `chest.open`, `glowbloom.lit`)
- [x] **Movement juice read from state:** landings by fall speed, wall-slide sparks, run dust, the last-heart heartbeat
- [x] Snaps reviewed in ♣ (dark) and a bright graybox; e2e, checks green; final Handoff

## 6. Rules
1. **Presentation only.** Never write to the sim. View randomness (`Math.random`) is fine (outside `src/sim`, `src/content`).
2. **Pixel discipline.** Particles are whole-pixel rects at snapped positions; colours from the palettes (`UNIVERSAL`, the biome's, `NIL`); glow is additive and dim; no camera zoom in play.
3. **Budget.** ≤ 1500 live particles, no allocations in the per-frame particle loop, one draw layer plus one additive layer.
4. **Photosensitivity.** Full-screen flashes ≤ 0.5 alpha and ≤ 3 frames; at most one per 0.5 s. Reduced motion: no flashes or impact frames, kicks and shake halved; rumble unchanged.
5. **Haptics never surprise.** Short, matched to the event, mixed (the stronger wins), silent when paused, at the table only for card handling.
6. The shared Phase 3 rules (any sibling brief §8) apply: progress protocol, branch `p3/particles`, never push, never merge into `main`, look at what you make.

## 7. Gate
- [x] Every deliverable above checked in snaps and in play (keyboard and, where possible, a controller).
- [x] `npm run typecheck`, `lint`, `test`, `levels:check`, e2e green; the Handoff names the next task.

Passed 2026-12-04 (P3-PX-T06).
