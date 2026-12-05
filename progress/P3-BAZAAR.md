# P3-BAZAAR: progress

The stream's living status (brief: `docs/phases/PHASE_3_BAZAAR.md`). **Start every session at the Handoff block.** Branch `p3/bazaar` from the `slice` tag, in its own worktree; dev port **5197**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Not started. The framework is frozen at the `slice` tag (P2-T17, 2026-12-04). |
| **Last completed** | — |
| **Next task** | Create the worktree and branch (brief §8 rule 5), `npm ci`, then the first item of the brief's §6 order of work. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5197 --strictPort`. |
| **Gotchas** | Framework frozen: changes go in Requests. Never stop 5173/5180/5190. Never push or merge into `main`. |

## Checklist (from the brief's §5)

**Joker shop**
- [ ] Tent layout per BIBLE §9.1 (drop-in, wares boardwalk, Motley's stage, boon altar + cabinet, exit flap); 3 palette variants
- [ ] Motley: an actor (`hazard` role, harmless) whose head swivels comedy/tragedy from `ctx.run.gold` vs the nearest price; barks on hit; 8–12 bark lines
- [ ] Pedestal, altar and cabinet art; the `shop.tooltip` overlay
- [ ] `fortune` overlay: 3 reels landing on the given result at 1.6 / 2.2 / 2.8 s, tease slip, fanfare or kazoo, the faces
- [ ] `prism-reel` overlay: a single mystical reel in a floating prism (≈ 2.4 s), landing on the given weapon; the old weapon shatters into card shards

**Weapons**
- [ ] ♣ Lantern Maul (stagger, shield break, charged slam and shockwave, air plunge)
- [ ] ♦ Glasswing Darts (3-dart fan, close flick, dart bounce)
- [ ] ♥ Ardent Rapier (4-hit chain, lunge finisher, Ardor healing)
- [ ] Tests: timings, damage, pogo ≥ base on surfaces, Ardor cap 2 per level; DPS within ±15% of the Edge (sustained, single target)

**Icons:**
- [ ] 13 boon icons (24×32, card frame, CSV rank, emblem)
- [ ] 5 ware icons (24×24 medallions)

**Ace sanctum**
- [ ] symmetric layout, god-rays, fountain centre-bottom; the layout uses biome `sanctum-<suit>` and prop `fountain-basin-<suit>` by id (fallbacks: the suit biome, a generic basin), chest on a dais
- [ ] fountain and chest art, drain animation
- [ ] cues `sanctum.fountain.gulp` (+ choir swell) and `sanctum.fountain.sip` (wimpy slurp + deflating whistle), chest open

**Faces and sound:**
- [ ] faces `A*` (by suit) and `JK*` (Red, Black, Loki)
- [ ] cues `shop.*`, `reel.*`, `weapon.{maul,darts,rapier}.*`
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
