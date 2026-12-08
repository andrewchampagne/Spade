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
| **State** | Not started. |
| **Next task** | K♣ King Beneath end to end (brain, sheet, minions, cues, VFX), then K♠, then K♦. |

## Handoff: ARENAS

| Field | Value |
|---|---|
| **State** | Not started. |
| **Next task** | `KC` room (terrain + `arenaFx.ts` seam), then its backdrop and light; then `KS`, `KD`. |

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | `src/phaser/arenaFx.ts`: per-card-id arena view hook in `LevelScene` (applied by the ARENAS stream) | Shaders and a dynamic backdrop need the scene | — | Done in-tree, review at P4 |
| 2 | Apply `BossDef.variants` (view/name/signature) at spawn | Three Kings are three defs today | Low | Open |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-08 | Scoped to the three Kings; contract (`arenaSpec.ts`, `beats.ts`), pack scaffold, two streams started. |
