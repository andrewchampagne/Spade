# P3-COURT: progress (the three King fights)

Branch `claude/three-boss-rooms-design-67a19d` (this worktree), dev ports **5195** (BOSSES) and **5194** (ARENAS). Brief: `docs/phases/PHASE_3_COURT.md`, **re-scoped by the user, 2026-12-08**: "make the 3 boss rooms: terraria boss level enemies, awesome, epic, visually stunning, haptics and particle effects; the levels can be minimal if unique with epic backgrounds; shaders and non-pixelated (or pixelated) lighting, ready to remove" and "i meant the three **king** rooms, not the jacks or the queens". Two streams, one worktree, disjoint files:

| Stream | Owns | Does |
|---|---|---|
| **BOSSES** | `src/content/court/bosses/**`, `assets/court/grids/**` (+ `assets/court/gen/**`, `assets/court/source/**`), `tests/court/bosses*.test.ts` | Three Kings: `king-beneath` (K♣), `king-of-the-pale-throne` (K♠), `iron-oak-king` (K♦): brains, art, minions, cues, VFX, haptics |
| **ARENAS** | `src/content/court/{levels,arena,biomes.ts}`, `src/phaser/arenaFx.ts` (+ its 3 hook lines in `LevelScene.ts`), `tests/court/arena*.test.ts` | Rooms `KC`, `KS`, `KD`: terrain, epic backdrops, lighting, shaders, reacting to boss beats |
| shared (read-only after the first commit) | `src/content/court/arenaSpec.ts`, `beats.ts`, `index.ts`, `index.view.ts` | The footprint and the `court.arena.<kind>` beat events |

**Decisions.** (1) The framework ignores `BossDef.variants` and the level lookup prefers a card's own id over `K*`, so each King is its own `BossDef` (bible §14.6 names) placed by its own level `KC`/`KS`/`KD`; K♥ (Summit King) waits for HEARTS and plays the test boss on a graybox until then. (2) The arena stream may add one small framework seam (`src/phaser/arenaFx.ts`, a per-card-id view hook) because shaders need the scene; flagged for Phase 4. (3) Lighting and shaders sit behind one switch so they can be dropped (`COURT_FX` in `arena/fx.ts`).

## Handoff: BOSSES

| Field | Value |
|---|---|
| **State** | **Reworked with SpriteCook (2026-12-08, branch `claude/spritecook-boss-redesigns-273525`).** New looks (the user): K♠ a nightly ghast with a crescent staff, K♦ a rugged evil bearded king (same size), K♣ a glowing cave monster. Art: `assets/court/source/` (3 SpriteCook 3×3 pose sheets + `spritecook-assets.json`), `assets/court/gen/` (`poses.ts` import: key, ÷3, suit-palette quantise; `kingArt.ts` clips from 9 key poses; `kings.ts` specs) → the three `court-king-*.grid.ts`. Fights simplified to three moves each; phase 2 = harder variants (`slam2` `cleave2` `decree2`/`charge2`, `base()` in `kingKit.ts`). Haptics light (`HAPTIC` 0.4 in `fx.kit.view.ts`). 52 court tests, 666 total green; snapped KC/KS/KD. |
| **Moves** | All: Slam (phase 2 Double Slam: turns to Nil at 18, 2nd blow at 44, waves 15 t/s), Cleave (phase 2 Backhand: turns at 16, 2nd arc at 40). K♣ decree Cave-In (phase 2: the lane jumps 7–11 tiles, a 2nd wave). K♠ decree Pale Toll (3 pillars; phase 2 five, faster) + cloud-floor phase 2. K♦ Charge (crash → guard open 170 ticks; phase 2 turns, lane back, runs again at 26 t/s). |
| **Not verified** | Phase 2 in game by eye (sheets and tests only), rumble on a pad, VFX in motion. Never played start to finish: tune by feel (`KING`, `BENEATH`, `PALE`, `OAK`). |
| **Next task** | (1) Play `?card=KC|KS|KD&hearts=9` both phases; tune the Backhand's 24-tick turn warning and the charge2 length (520 ticks) first. (2) Ask the user whether to keep the armoured front (kept; a complexity source). (3) SpriteCook has 4 credits left (free tier): pose edits need the user's top-up. |
| **Gotchas** | Framework stages have fixed lengths: a longer phase-2 move is its own `AttackDef` (`<id>2`, cues registered by `kingCues`). Pose geometry for VFX is per King at the top of each `fx*.view.ts` (from `artifacts/kings/geom.ts`-style rulers). `art:build` rebuilds all Kings (about 40 s). Light pools tint sprites: K♣'s is cyan or his crystals go green. |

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
| 3 | `SHOT_ATLAS` / `SHOT_TRAILS` entries for `court-pale-scythe` | The Pale King's throw | — | Dropped (the throw is gone, 2026-12-08) |
| 4 | `cueVfx` (`src/phaser/vfx.ts`): also play `cue.boss.<id>.<attack>.<tell\|attack>` effects, like `enemy.*` | Boss tells/attacks could hook VFX by cue instead of brain events | Low | Open (worked around) |
| 5 | `BossDef` per-phase `gap` (idle 60 → 48 in phase 2, bible §14.5) | `gap` is one number per def; the Kings use 60 in both phases | Medium | Open (tuning below) |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-08 | Scoped to the three Kings; contract (`arenaSpec.ts`, `beats.ts`), pack scaffold, two streams started. |
| 2 | 2026-12-08 | BOSSES: King Beneath, King of the Pale Throne, Iron Oak King (brains, King rig and sheets, crystal hazard, cues, VFX and haptics, 43 tests). Tuning logged: (a) idle gap 60 in both phases (bible's 48 in phase 2 needs a per-phase gap, Requests 5); (b) guard opens during the recovery of slam, decree, beam, throw and charge (so the Edge has a punish window against the armoured front; cleave recovery stays guarded: hit his back or pogo); (c) HP stays 420; analytic fight ≈ 55 s for a player landing 2 Edge hits per cycle (≈ 75 s at 15 dmg); (d) the charge's recovery 200 ticks and its run 22 tiles/s over 170 ticks; (e) slam shockwave 12 tiles/s, 1 tile tall, 24 tiles of reach, the maul's crush 1.7 tiles around the impact (4.4 tiles ahead). |
| 3 | 2026-12-08 | BOSSES rework (SpriteCook, the user: simpler, better design and animation, light haptics, phase 2 harder). Removed: K♣ Heartlight beam, K♠ scythe throw, K♦ thornroot levy and phase-2 squires (each King: slam, cleave, decree/charge). Tuning: (a) phase 2 = `slam2` (active 66, recover 150, turn 18, 2nd impact 44, waves 15 t/s), `cleave2` (active 60, turn 16, 2nd arc 40), K♠ `decree2` 5 pillars at 14/30/46/62/78 (active 58), K♣ `decree2` lane half 2.2, shift 7–11 at active 64, lead 48 (active 176), K♦ `charge2` (active 520, pause 30, glow 60, 26 t/s, stun 140); (b) charge: active 240, recover 60, guard open from the crash for 170 ticks (`open`), weight 2; (c) slam lands 2.4 (K♠ K♣) / 3.4 (K♦) tiles ahead, was 4.4 (the new weapons); (d) K♠ sweep reach 6.6 → 5.2 tiles (the staff); (e) K♣ crystals 2 on the first blow, +1 on the Double Slam's second; (f) shake slam 0.38, cleave 0.22, big 0.45, small 0.14, rumble × 0.4; (g) crown pogo point 6 → 5.2 tiles up; (h) K♣ light pool cyan. |
