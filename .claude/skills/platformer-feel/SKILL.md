---
name: platformer-feel
description: Nil's movement and hit feel in SPADE's fixed-tick, Celeste-style pure-TS sim with Phaser as the view — where the feel constants live, the jump techniques (variable jump, apex hang, fall gravity, coyote, buffer, corner correction, drop-through), pogo, hurt, hit-stop, the movement boons, traversal forces, the camera, pixel snapping and the Phaser view pitfalls, and how a change ripples into the level validator. Use before touching src/sim/platformer/**, combat or hit feel, a movement boon, a traversal mechanic, the level camera or LevelScene rendering of actors.
---

# Platformer feel

The demo's controller, its `FEEL` constants unchanged, extended with vines, ropes, gusts, pushes and the gravity flip; Phaser only draws. Fun first (BIBLE §1.2): forgiving inputs, juicy hits, nothing floaty. BIBLE = `DESIGN_BIBLE.md`, ARCH = `ARCHITECTURE.md`.

## Read first
- BIBLE §2.2 (controls), **§3 (movement constants, camera, hearts and hazards, feedback, the base-kit rule)**, §7 (weapon chains, per-weapon pogo), §8.2 (Hermes, Iris, Fūjin), §12 (your biome's traversal mechanics).
- ARCH §3 (the loop), §4.2 (sim ↔ view boundary), §5.4 (the validator), §13 (the demo files: `controller.ts`, `collide.ts`, `tilemap.ts`).

## Sim rules
- **One fixed 120 Hz tick**, an accumulator, a frame clamp, a tick cap. Never integrate with frame time; never scale `dt` inside the controller.
- **Celeste-style collision:** AABB actors against grid solids; move X then Y, each carrying a sub-pixel remainder, resolving one axis at a time.
- **Pure and headless** (hard rule 2). The validator models this controller's reach, so **any feel change can change every level's reachability**.
- **Input** is sampled once per tick; presses inside one frame are edge-queued; gameplay reads actions, never keys.
- **One constants object** (`FEEL`, in `src/sim/tuning.ts` after the port), in seconds and tiles, converted to ticks once. Each value cites its BIBLE §.
- **Determinism:** same seed + same per-tick inputs → same state hash (a unit test).

## Techniques (values: BIBLE §3, §7, §8.2)
- **Variable jump:** releasing jump while rising cuts vy, once per jump. **Apex hang** while held near the apex. **Fall gravity** multiplier, clamped at max fall.
- **Coyote** after walking off a ledge (never after a jump). **Buffer:** a jump pressed shortly before landing fires on landing.
- **Corner correction:** upward only, prefers the input direction. **Drop-through:** S + Space on a one-way.
- **Attack buffering:** a press during recovery queues the next chain hit (fun-first rule 1).
- **Pogo:** a down attack hitting an enemy, seal, bell, spikes or other pogo surface sets vy to the weapon's pogo and refunds dash and double jump. On pogo surfaces every weapon pogoes at least the base value (tested).
- **Hurt:** whole hearts, i-frames, knockback with a no-control window. **Hit-stop** skips sim ticks only; shake, flashes, particles and UI keep real time.
- **Hazards** cost 1 heart and respawn Nil at the last safe ground after a short fade.
- **Fūjin dash:** gravity off, no i-frames, one per airtime, refreshed on ground or pogo. **Iris:** tap Space in the air; refreshed likewise. **Hermes** feeds `MoveMods`.
- **Forces and attachments** (updrafts, bounce, gusts, vines, ropes, the God's gravity flip) are sim modules; their numbers live in the biome's bible §.

## Camera (BIBLE §3.2)
Critically damped follow, look-ahead, vertical dead zone, look up/down, optional room clamps with eased changes, trauma shake. Edges: a free level clamps to its bound (≤ 1 tile shows); a card level (shop, Void, God, RULES) shows up to 3 tiles past its frame (RULES: the gilt onto the felt; the rest frameless, onto their own sky); a level smaller than the view is centred (free: over the far backdrop). Zoom is **always 1 in play** (only the dive ease may zoom).

## Phaser view pitfalls
- `pixelArt: true`, `roundPixels: true`, no antialias. Draw at `snap(lerp(prev, cur, alpha))`: interpolate first, then snap. Snapping in the sim, or before interpolating, jitters by a pixel.
- Sprites' origins sit at the feet: a grounded actor's feet land exactly on the tile's top row. One rounding rule for every actor.
- No runtime sprite scaling or rotation (squash and stretch come from frames); flips are fine. VFX may rotate and scale.
- `LevelScene.update()` never mutates the sim. Create and destroy sprites by actor `uid`; don't leak them between restarts.
- Don't use Phaser Arcade/Matter physics, tweens on gameplay objects, or Phaser's own timers for gameplay: the sim owns time.
- `?hitboxes` draws sim boxes; up to half a pixel off the art is expected.

## When you change feel
1. Phase 2/4: change the code (citing the BIBLE §), log the change in `PROGRESS.md` decisions. Phase 3: streams don't own `src/sim/`; add a request to your progress file.
2. `npm test` and `npm run levels:check` (every level).
3. Play it: `?card=<id>&hitboxes`, `?god`, `?boons=iris,fujin,hermes`, each weapon via `?weapon=`.
4. The base-kit rule holds: every level beatable without boons.

## Checklist
- [ ] Constants in one place, each citing its BIBLE §; no magic numbers in logic
- [ ] No frame-time integration, no `dt` scaling in the controller; hit-stop skips ticks
- [ ] Coyote, buffer, corner correction, attack buffering all work (try them on purpose)
- [ ] Pogo refunds dash and double jump; surface pogo ≥ base for every weapon
- [ ] Interpolate then snap; feet on the tile row; zoom 1 in play
- [ ] Determinism test passes; `levels:check` still green
- [ ] It feels good in the hands: played for a minute, not just tested
