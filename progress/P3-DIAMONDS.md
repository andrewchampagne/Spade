# P3-DIAMONDS: progress

The stream's living status (brief: `docs/phases/PHASE_3_DIAMONDS.md`). **Start every session at the Handoff block.** Branch `p3/diamonds` from the `slice` tag, in its own worktree; dev port **5193**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Not started. The framework is frozen at the `slice` tag (P2-T17, 2026-12-04). |
| **Last completed** | — |
| **Next task** | Create the worktree and branch (brief §8 rule 5), `npm ci`, then the first item of the brief's §6 order of work. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5193 --strictPort`. |
| **Gotchas** | Framework frozen: changes go in Requests. Never stop 5173/5180/5190. Never push or merge into `main`. |

## Checklist (from the brief's §5)

**Biome kit**
- [ ] 47-blob tileset from your ramps (readable top edge, darker interior), backwall, the level's dark bound (deep rock or darkness, never gilt) read against it
- [ ] 3–4 parallax layers + foreground silhouettes (≈ 1.3× scroll), fogged toward your fog colour
- [ ] Edge decor, ≥ 6 prop types (the named ones plus your own), ambient particles, background life (BIOME_KIT §3)
- [ ] Light setup (darkness, light colours, pools) per BIBLE §12.4
- [ ] Skins (`BiomeDef.skins`, BIOME_KIT §2) for the framework pieces and every mechanic: vines, swinging ropes, pendulum axes (a `hazard` actor), brambles (spike skin), blood bog
- [ ] Hazard actor: the `pendulum` axe (BIOME_KIT §4)
- [ ] Rank-7 threat visuals: Wildfire, from below; nest pod; Pip-Bearer seal-carrier look

**Enemies**
- [ ] Squire (crawler, rank 2; buckler blocks the first hit)
- [ ] War Hawk (flitter, 3)
- [ ] Longbow Archer (ranged, 4)
- [ ] Ballista (sentinel, 5; bolts become ledges via `ctx.setTile`)
- [ ] Shieldbearer (warden, 6)
- [ ] Lancer Knight (brute, 8)
- [ ] Knight-Errant (elite, 10)
- [ ] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

**Levels**
- [ ] Theme table in your progress file, before 2D: per rank its name, `shape`, landmark and signature feature; the shape rules hold on paper
- [ ] 2D
- [ ] 3D
- [ ] 4D
- [ ] 5D
- [ ] 6D
- [ ] 7D
- [ ] 8D
- [ ] 9D
- [ ] 10D
- [ ] Each: `levels:check` green (bucket, seals, spread, shapes, rolled threat, mob share, base-kit reach), previews opened at 3 seeds (`levels:preview <id> --seed n`), played start to finish within its target time at 2 seeds (`?card=<id>&seed=n`)

- [ ] Ace sanctum skin (brief §5)
- [ ] Gate (brief §7) passed

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|

## Session log

| # | Date | Summary |
|---|---|---|
