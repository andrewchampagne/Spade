# P3-CLUBS: progress

The stream's living status (brief: `docs/phases/PHASE_3_CLUBS.md`). **Start every session at the Handoff block.** Branch `p3/clubs` from the `slice` tag, in its own worktree; dev port **5191**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | **In progress** (2026-12-04). Branch `p3/clubs` from `slice`, in the desktop app's worktree `.claude/worktrees/phase-3-stream-startup-6ccffe` (`npm ci` done). Brief §6 step 1 (the look) done; steps 2–5 to go. |
| **Last completed** | **P3-CL-T01**: ♣ kit v2 on graybox 2♣ and 4♣. `assets/clubs/kit.ts` → `clubs-tiles` (seed 26, darker interior), `clubs-mech` (lip-less backwall two steps under terrain), `clubs-far/mid/near` (PFC layers fogged; cyan pinpricks far, amber sparks mid), `clubs-fg` roots. `src/content/clubs/biome.ts`: biome `C` overrides core's; a `bedrock` 2nd ramp makes the bound near-black (Decisions). Decor, lantern and glowbloom skins still point at `core-clubs-*`. Snaps: `artifacts/clubs/k2-2C.png`, `k2-4C.png` (baseline `base-*.png`). |
| **Next task** | **P3-CL-T02: the theme table** (brief §6 step 2): add a `## Theme table` section (after the checklist) for ranks 2–10 (4♣'s row = its current `terraces` shape unless re-cut): name, `shape` (≥ 6 kinds, never the same on consecutive ranks), landmark, signature feature, rank setup (BIBLE §6.1), size bucket. Read first: `card-level-authoring` skill, BIBLE §5, §6.1, §13.1–13.2. Then **T03: Glowmite (crawler) → 2♣**. |
| **How to verify** | `npm run typecheck`, `lint`, `test` (230), `levels:check` (59/59); `npm run art:build` (deterministic: no diff in `assets/core`); dev: preview `spade-clubs` (5191); `SPADE_PORT=5191 npm run snap -- "?card=2C&seed=2" artifacts/clubs/x.png --wait 3500`. |
| **Gotchas** | Framework frozen: changes go in Requests. The view reads only `decorTop/Bottom/Side`, `lantern`, `glowbloom` skins (Request #2). Parallax shows only through `:` sky windows: use them in levels. Tilesets must come from `kit.ts` (the scene slices the PNG as an 8-column grid, so a grid sheet can't stand in). Never stop 5173/5180/5190. Never push or merge into `main`. |

## Checklist (from the brief's §5)

**Biome kit**
- [x] 47-blob tileset from your ramps (readable top edge, darker interior), backwall, the level's dark bound (deep rock or darkness, never gilt) read against it
- [x] 3–4 parallax layers + foreground silhouettes (≈ 1.3× scroll), fogged toward your fog colour
- [ ] Edge decor, ≥ 6 prop types (the named ones plus your own), ambient particles, background life (BIOME_KIT §3)
- [x] Light setup (darkness, light colours, pools) per BIBLE §12.2
- [ ] Skins (`BiomeDef.skins`, BIOME_KIT §2) for the framework pieces and every mechanic: glowbloom light-bridges, bounce mushrooms, lanterns (light sources), falling stalactites (a `hazard` actor), black water
- [ ] Hazard actor: falling `stalactite` (BIOME_KIT §4)
- [ ] Rank-7 threat visuals: Rising Dark, from below; nest pod; Pip-Bearer seal-carrier look

**Enemies**
- [ ] Glowmite (crawler, rank 2)
- [ ] Wisp (flitter, 3)
- [ ] Lantern Monk (ranged, 4; polish the core one and override `lantern-monk`)
- [ ] Prism Sentinel (5)
- [ ] Candlewarden (warden, 6)
- [ ] Quartz Hulk (brute, 8)
- [ ] Lantern Revenant (elite, 10)
- [ ] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

**Levels**
- [ ] Theme table in your progress file, before 2C: per rank its name, `shape`, landmark and signature feature; the shape rules hold on paper
- [ ] 2C
- [ ] 3C
- [ ] 4C
- [ ] 5C
- [ ] 6C
- [ ] 7C
- [ ] 8C
- [ ] 9C
- [ ] 10C
- [ ] Each: `levels:check` green (bucket, seals, spread, shapes, rolled threat, mob share, base-kit reach), previews opened at 3 seeds (`levels:preview <id> --seed n`), played start to finish within its target time at 2 seeds (`?card=<id>&seed=n`)

- [ ] Ace sanctum skin (brief §5)
- [ ] Gate (brief §7) passed

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | Render the `drips` particle preset (`src/phaser/biomeView.ts` only draws `spores`) | BIBLE §12.2 particles: "cyan spores rising, drips"; `C` lists `drips` already | Low | Open |
| 2 | Read the remaining `BiomeDef.skins` slots in the view (`seal`, `exit`, `nest`, `bearer`, `threat`, `oneway`, `spikes`, `crumble`, `bounce`, `liquid`, `bridge`, `gate`…); today only `decor*`, `lantern`, `glowbloom` are read, the rest come from `<tileset>-mech` or placeholders | The skins deliverable (index gate, Pip-Bearer seal, nest pod, Rising Dark) can't show without it | Medium | Open |
| 3 | `tools/art/kit.ts`: honour `TilesetSpec.edge` / `texture`; break the interior texture's 16 px period (it reads as a weave on big masses) | Large solid masses look flat or patterned; seed 26 is the quietest workaround | Low | Open |
| 4 | Name the bound's colours (e.g. `BiomeDef.bound`) instead of taking the 2nd ramp positionally (`freeLayout.ts` bound and index gate) | Works today via the `bedrock` ramp (Decisions); a named field is clearer for every suit | Low | Open |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-04 | Biome `C` ramps start `void`, `bedrock` (`#07060f`, `#2f3a60`, `#56679a`), then the `CLUBS` ramps: the free-layout view paints the bound and the index gate from the 2nd ramp, so the bound is near-black with a rim-stone lip and the gate posts gain contrast | `src/content/clubs/biome.ts` |
| 2026-12-04 | Tileset: interior void 3 (a step darker than the slice's), cracks void 2, rim stone 1–3; backwall void 0/1 with no slab lips (two steps under the terrain, BIBLE §12.7); seed 26 (quietest of 12 tried) | `assets/clubs/kit.ts` |
| 2026-12-04 | Decor, lantern and glowbloom skins keep `core-clubs-*` until the decor and props pass (checklist item 3) | `biome.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-04 | Stream started (the user: "start one of the streams", ≤ 1 subagent; CLUBS per PROGRESS). T01: ♣ kit v2 (tiles, mech, parallax, light, dark bound), snapped on 2♣ and 4♣, sheets reviewed. |
