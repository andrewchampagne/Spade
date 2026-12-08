# P3-COURT: progress (the three King fights)

Branch `claude/three-boss-rooms-design-67a19d` (this worktree), dev ports **5195** (BOSSES) and **5194** (ARENAS). Brief: `docs/phases/PHASE_3_COURT.md`, **re-scoped by the user, 2026-12-08**: "make the 3 boss rooms: terraria boss level enemies, awesome, epic, visually stunning, haptics and particle effects; the levels can be minimal if unique with epic backgrounds; shaders and non-pixelated (or pixelated) lighting, ready to remove" and "i meant the three **king** rooms, not the jacks or the queens". Two streams, one worktree, disjoint files:

| Stream | Owns | Does |
|---|---|---|
| **BOSSES** | `src/content/court/bosses/**`, `assets/court/grids/**` (+ `assets/court/gen/**`), `tests/court/bosses*.test.ts` | Three Kings: `king-beneath` (K♣), `king-of-the-pale-throne` (K♠), `iron-oak-king` (K♦): brains, art, minions, cues, VFX, haptics |
| **ARENAS** | `src/content/court/{levels,arena,biomes.ts}`, `src/phaser/arenaFx.ts` (+ its 3 hook lines in `LevelScene.ts`), `tests/court/arena*.test.ts` | Rooms `KC`, `KS`, `KD`: terrain, epic backdrops, lighting, shaders, reacting to boss beats |
| shared (read-only after the first commit) | `src/content/court/arenaSpec.ts`, `beats.ts`, `index.ts`, `index.view.ts` | The footprint and the `court.arena.<kind>` beat events |

**Decisions.** (1) The framework ignores `BossDef.variants` and the level lookup prefers a card's own id over `K*`, so each King is its own `BossDef` (bible §14.6 names) placed by its own level `KC`/`KS`/`KD`; K♥ (Summit King) waits for HEARTS and plays the test boss on a graybox until then. (2) The arena stream may add one small framework seam (`src/phaser/arenaFx.ts`, a per-card-id view hook) because shaders need the scene; flagged for Phase 4. (3) Lighting and shaders sit behind one switch so they can be dropped (`COURT_FX` in `arena/fx.ts`).

## Handoff: BOSSES

| Field | Value |
|---|---|
| **State** | **All three Kings done and committed (2026-12-08).** `src/content/court/bosses/`: `kingKit.ts` (the shared Sovereign brain: walk, tell, slam waves, cleave, armoured front, crown ×1.5, guard open in heavy recoveries, beats, phase hook, hover, `kingAnims`), `beneath.ts` + `crystal.ts` (K♣, falling-crystal hazard), `pale.ts` (K♠), `ironoak.ts` (K♦), `cues.ts` (`kingCues`), `fx.view.ts` + `fx.kit.view.ts` + `fx.pale.view.ts` + `fx.oak.view.ts`, `fxCodes.ts`. Art: `assets/court/gen/` (`rig.ts` the pose-driven 160×128 King painter, `clips.ts` shared poses, `<king>.ts` skins, `<king>Clips.ts`, `sheet.ts`) → `assets/court/grids/court-king-{beneath,pale-throne,iron-oak}.grid.ts` (+ `court-crystal-fall`), atlases committed. `tests/court/bosses.test.ts` (43 green). Snapped `?card=KC/KS/KD`: all spawn, title card, fight. |
| **Signatures** | K♣ slam drops 2 (3 in phase 2) crystals over Nil (a 60-tick shiver over a floor marker, pogo-able); decree = cave-in with one lit safe lane; extra `beam` (Heartlight: tracks Nil, locks at tick 50, beam). K♠ cleave = scythe sweep (6.6 tiles); decree = the Pale Toll (pillars marked where Nil stands, 60 ticks ahead); extra `throw` (heavy boomerang scythe); phase 2: the floor becomes `-` cloud islands over a 3-deep pit, he hovers; his death restores the floor. K♦ decree = thornroot levy (roots 3.2 tall); extra `charge` (lane glow 96 ticks, run at 22 t/s, wall crash, guard open 1.7 s); phase 2 calls two `squire`s. All: phase 2 at 50% (damaged look: the clip set repeats suffixed `2`). |
| **Not verified** | By eye only: the VFX in motion (no screen recording; snapped stills), controller rumble (no pad), phase-2 art in game. The Pale throw's projectile has no art (see Requests 3). Never played start to finish by a human: tune by feel (`KING`, `BENEATH`, `PALE`, `OAK` constants). |
| **Next task** | (1) Play each King (`?card=KC|KS|KD&hearts=9`, `?hitboxes`) and tune: the charge's 1.7 s recovery and the cave-in lane width are the likeliest to feel off. (2) Art polish on the rig (`assets/court/gen/*.ts`): leg proportions read stubby, armour is flat against dark rooms (raise the rim), phase-2 looks could be bolder; then `npm run art:build` (about 40 s) and look at `assets/court/atlas/*.png`. (3) Optional final-stand third phase (not built: fairness first). |
| **Gotchas** | `art:build` regenerates every King sheet from code (about 30 s each machine); preview one frame fast with a script that calls `paintKing(skin, pose)` (see `rig.ts`). The framework calls `brain.attack` only in windup/active/recover and `idle` in idle: nothing ticks during roar/defeat, so hazards the brain owns (waves, columns) freeze through a roar (cleared in `onPhase`). Summon cap 3 alive per boss: the crystals die on landing, which frees it. `ctx.setTile` takes FULL-GRID tiles. Cues for boss VFX: `cueVfx` only plays `enemy.*` cue effects, so every boss effect here is brain-emitted `court.<king>.<name>` (Requests 4). |

## Handoff: ARENAS

| Field | Value |
|---|---|
| **State** | **Done and committed (2026-12-08).** Rooms `KC`, `KS`, `KD` (`src/content/court/levels/`), biomes `court-kc/ks/kd` (`biomes.ts`), view layers (`arena/*.view.ts`), tests `tests/court/arena.test.ts` (6 green). `levels:check` green; snapped and reviewed all three, plus phase-2 states. |
| **How it attaches (no framework edit)** | An invisible `court-stage` actor (`arena/stage.ts`, sheet `court-stage`, sealed ceiling pocket at interior x 24) emits `court.arena.install` every 2 s; `index.view.ts` registers `court.arena.<kind>` VFX; `installRoom(scene)` reads the level from `scene.sys.settings.data.sim`, builds the room, attaches the post pass and ticks on the scene's POST_UPDATE until SHUTDOWN. Boss lookup reads `sim.state.actors`. A first try at an `src/phaser/arenaFx.ts` seam was dropped (the framework is frozen). |
| **Switch** | `?nofx` in the URL, or `COURT_FX` in `arena/fx.view.ts`: lights and the shader off, painted backdrops stay. Delete `arena/` + its import in `index.view.ts` to drop everything. |
| **Next task** | (1) When the bosses land, play `?card=KC/KS/KD` with each real King: check the crown light, slam ripples and phase-2 mood against their beats; tune ripple/chroma/bloom if any looks weird. (2) K♥ Summit King room when HEARTS merges (a fourth `KH` + `court-kh`). (3) Optional polish: a gate-open glow on `E` when the court falls; light the lane for the Iron Oak charge from the `beam` beat. |
| **Gotchas** | Emissive overlays above the darkness layer (depth 99) cover actors: use soft additive glows instead (done). Layers are 832×448, parallax scroll factor `f`, centred on the camera's mid-scroll (`env.layer`). Lightning in K♠ is a ≤ 0.12-alpha glow, off under reduced motion. |

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | `src/phaser/arenaFx.ts`: per-card-id arena view hook in `LevelScene` (applied by the ARENAS stream) | Shaders and a dynamic backdrop need the scene | — | Done in-tree, review at P4 |
| 2 | Apply `BossDef.variants` (view/name/signature) at spawn | Three Kings are three defs today | Low | Open |
| 3 | `SHOT_ATLAS` / `SHOT_TRAILS` entries for `court-pale-scythe` (a boomerang scythe projectile with a trail) | The King of the Pale Throne's throw uses a generated placeholder sprite until it has an atlas | Low | Open |
| 4 | `cueVfx` (`src/phaser/vfx.ts`): also play `cue.boss.<id>.<attack>.<tell\|attack>` effects, like `enemy.*` | Boss tells/attacks could hook VFX by cue instead of brain events | Low | Open (worked around) |
| 5 | `BossDef` per-phase `gap` (idle 60 → 48 in phase 2, bible §14.5) | `gap` is one number per def; the Kings use 60 in both phases | Medium | Open (tuning below) |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-08 | Scoped to the three Kings; contract (`arenaSpec.ts`, `beats.ts`), pack scaffold, two streams started. |
| 2 | 2026-12-08 | BOSSES: King Beneath, King of the Pale Throne, Iron Oak King (brains, King rig and sheets, crystal hazard, cues, VFX and haptics, 43 tests). Tuning logged: (a) idle gap 60 in both phases (bible's 48 in phase 2 needs a per-phase gap, Requests 5); (b) guard opens during the recovery of slam, decree, beam, throw and charge (so the Edge has a punish window against the armoured front; cleave recovery stays guarded: hit his back or pogo); (c) HP stays 420; analytic fight ≈ 55 s for a player landing 2 Edge hits per cycle (≈ 75 s at 15 dmg); (d) the charge's recovery 200 ticks and its run 22 tiles/s over 170 ticks; (e) slam shockwave 12 tiles/s, 1 tile tall, 24 tiles of reach, the maul's crush 1.7 tiles around the impact (4.4 tiles ahead). |
