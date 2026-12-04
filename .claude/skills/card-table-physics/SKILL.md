---
name: card-table-physics
description: Rules for SPADE's 3D card table in three.js + Rapier, ported from the demo the user loves — RNG owns the order, the frozen squared stack, body modes, grab/release, the light wash palm, riffle choreography, flutter aerodynamics, memory rules, and rendering the table on the 640×360 pixel grid. Use before writing or changing anything in src/table/** (TableScene, props, cards, physics, shuffle, portal, pixel post).
---

# Card table physics

Ported from v1's `rapier-card-physics` skill, which came from the demo. The demo's settings are verified and **the user loves the result: port them unchanged.** BIBLE = `DESIGN_BIBLE.md`, ARCH = `ARCHITECTURE.md`.

## Read first
- BIBLE §4.2 (what v2 changes on the table), §4.5 (order and shuffles), §4.6 (the Void deal).
- ARCH §3 (the loop: one world at a time), §6 (transition), §7.4 (pixel post), §13 (the files to port and from where), §14 (gotchas).
- `docs/reference/SHUFFLE_SCENE.md` and `docs/reference/DEMO_FACTS.md`: every layout, timing and physics value. The numbers live in the ported code (`src/table/physics/cardPhysics.ts`, `TableScene.ts`) after P2-T11.

## Non-negotiables
- **Game logic owns the deck order; physics only animates it.** `src/sim/deck` decides every order from the seeded `deck` stream. Never read an order back from bodies.
- Rapier is for the table only. One fixed 120 Hz tick, exactly one `world.step()` per tick; the renderer interpolates (slerp for rotations).
- The shuffle visuals are cosmetic: never drive game timing from physics.

## World and cards
- Units are centimetres. `ColliderDesc.cuboid` takes **half**-extents.
- Keep the demo's `lengthUnit`: it scales Rapier's tolerances past a card's thickness. Change it and stacks jitter, interpenetrate, and slow cards sleep early.
- Keep the stiffened contacts (`contact_natural_frequency`, `normalizedAllowedLinearError`). The default soft contact lets a resting card sink its own thickness.
- Soft CCD prediction always on; hard CCD toggled per body by speed, every tick.

## Stack, sleep and body modes
- **Never simulate the squared deck as dynamic bodies.** The squared deck and settled discards are **frozen** (fixed) bodies at exact slot poses; only loose cards are dynamic.
- **Never force-sleep one body** while cards rest on it: islands desync and stacks tunnel. Let island sleeping work.
- Spill before washing (`shuffle/spill.ts`, v1's version with the jitter fix): interpenetrating spawns explode.
- The safety net lifts anything below the table back up and counts it; `rescuedBodies` must stay 0.

## Grab, scripted moves, release
- A grabbed card stays **dynamic**, steered by a clamped PD controller toward the smoothed cursor, dominance +1. Tune near critical damping.
- **Kinematic bodies only for scripted moves** (draw, flip, dive, discard, the Void deal), collision-filtered away from the stack. Never drive a kinematic body into the stack.
- **Release:** switch to dynamic **first**, **then** restore velocity from the pose ring buffer (a type switch resets velocity), then wake neighbours.

## Wash and riffle
- **Wash:** the palm is a **light** disc riding on the cards, PD-driven in x/z only, **no** dominance. A dominant palm crushes cards through the table; a hovering one misses them.
- **The riffle is choreography** (rigid bodies can't bend): a Binomial cut, the vertex-shader bend (`BEND_GLSL`), drop order by Gilbert–Shannon–Reeds on the deck stream, per-card arcs, square-up and a hidden settle.

## Flutter aerodynamics
For every awake card, every step, as impulses (force × dt): quadratic normal drag at the centre of pressure (`applyImpulseAtPoint`, so cards tumble), tangential and quadratic angular drag, a ground effect near the felt (cards glide), `|v·n|` drives the bend uniform. Sanity check: a dropped card reaches the terminal speed its coefficients predict.

## Memory
- `free()` every `World` and `EventQueue` you dispose; never touch a removed body.
- `translation()`, `rotation()`, `linvel()` allocate: read each once per tick, awake bodies only (`forEachActiveRigidBody`), into pooled storage.

## Pixel rendering (v2)
- The table renders at **640×360** (`frame.ts`, re-gridded), then the table post (Bayer dither, soft quantize toward `TABLE` in `src/content/palettes.ts`, on sRGB-encoded colour), then the integer upscale. Never at screen resolution; nearest-neighbour only.
- Card faces and backs are 126×176 pixel art; they are the only table textures with linear filtering and mipmaps (minified on the table).
- Flames are pixel flipbooks with additive halos; dust motes are single pixels.
- At the reveal the active card's face shows the **level miniature** Phaser rendered (ARCH §6.1); the portal dive must end with the face filling the view where the level's first frame lands.
- No Altar, no Wardrobe, no prop clicks. The Dealer silhouette stays (no dialogue).
- Thin cards alias at 640×360: judge the stack, edges and foil in snaps, not in code. three r187 gotchas: ARCH §14.

## Verify
- `?skipShuffle` or the plain table; `window.__SPADE__.state()` shows the flow state.
- The stack settles and sleeps; riffle and wash both feel like the demo; a released card keeps its throw; cards flutter and land face-up; the same seed and shuffle inputs give the same order (unit test).
- Snap it: `npm run snap -- "http://127.0.0.1:5190/?seed=1" artifacts/table.png`, then **open the PNG**. Compare side by side with the demo (`C:\dev\Spade`, port 5173 if the user runs it).

## Checklist
- [ ] Order comes from `src/sim/deck`, never from physics
- [ ] Squared deck and settled discards are frozen bodies; `rescuedBodies` is 0
- [ ] Release = dynamic first, then velocity
- [ ] Wash palm is light, no dominance
- [ ] Rendered at 640×360 through the pixel post, nearest upscale
- [ ] Demo timings and layout unchanged (SHUFFLE_SCENE §3), Altar and Wardrobe gone
- [ ] Bodies and worlds freed; no per-tick allocations for sleeping bodies
- [ ] Snap taken and looked at next to the demo
