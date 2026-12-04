---
name: card-level-authoring
description: How to author SPADE's card-shaped levels — the LevelDef module format and glyphs, sizes by rank (2 smallest, 11 the full card), the generated frame and corner-index nooks, pip seals at the printed pip spots, the nine rank setups and threat budgets, the "full, not floaty" Hollow Knight rules, the fun-first rules, levels:check and levels:preview, and the review checklist. Use before writing or changing any src/content/*/levels/*.ts file, or the level builder and validator.
---

# Card level authoring

Every number card is a hand-built level shaped like its card. The user: "make the levels appear full … not just a bunch of random platforms … very similar to hollow knight", and "fun to play … simple and smooth". BIBLE = `DESIGN_BIBLE.md`, ARCH = `ARCHITECTURE.md`.

## Read first
- BIBLE §5 (sizes, card shape, full rules, seals and pip spots), §6 (the nine setups, budgets, objective kit, the rank-7 threats), §1.2 (fun-first), §3.1 (the jump envelope), §12 (your biome's mechanics), §13.1 (role costs).
- ARCH §5 (module format, glyphs, builder, validator, preview).
- The schema: `src/schema/level.ts`.

## The format (ARCH §5)
- One module per card: `src/content/<pack>/levels/<id>.ts` default-exporting a `LevelDef`.
- `grid`: exactly the **interior** (the size minus the 2-tile frame on each side), top to bottom. Terrain glyphs: `. : # = ^ - % ~ | * & + !`. Every other character is a legend letter; `P` = pip seal.
- The builder adds the frame, the rounded corners and the two **corner nooks** (3×4 interior tiles at top-left = drop-in, bottom-right = exit). Leave those cells `.`.
- Enemies, props, urns and glowblooms go in `legend` (or `entities` when they need props). Arena waves go in `arenas`.

## Sizes (BIBLE §5.1)
2: 11×17 interior … 10: 42×61. Rank 2 fits on one screen; plan around the view (40×22.5 tiles). Courts, Void and God are landscape 66×46 interiors.

## Authoring order
1. **Solid card.** Start every row as `#`.
2. **Route.** Carve from the top-left nook to the bottom-right nook: rooms, shafts, tunnels. Walls and floors ≥ 2 thick.
3. **Seals.** Run `npm run levels:check <id>`: it prints the pip spots in interior tiles. Put N seals near them, on or just off the route (a short detour, never a backtrack chore).
4. **Setup.** Build the rank's set piece (ambush arena, trap gauntlet, Pip-Bearers, pursuit route, siege rooms, nests, crucible arenas).
5. **Support every platform:** ledges grow from walls; free platforms hang on chains, stand on pillars or ruins, or are branches.
6. **Teach, then test.** Show the biome mechanic safely once, then with stakes. One new idea per level.
7. **Enemies** within the threat budget (±15%), only roles introduced at this rank or below.
8. **Dress:** at least one prop cluster per room, a landmark, one secret (`%` wall hiding an urn or a shortcut), 0–2 urns.
9. **Validate and look:** `levels:check`, `levels:preview`, then play it.

## Fun-first rules for levels
- Short: hit the target time (BIBLE §6.1). Cut anything that's just walking.
- Readable: hazards glow; the route reads from the drop-in; the exit nook is visible once it opens.
- Fair: no blind drops onto hazards; enemies placed so their windup is seen; checkpoints aren't needed because hazards respawn you nearby.
- Flow: let a skilled player chain jumps, pogoes and kills without stopping.
- Use the jump envelope (BIBLE §3.1): rise ≤ 4 tiles, gaps ≤ 6 at full speed. Ranks 2–4 never need a precise jump.

## Tools
- `npm run levels:check [id…]`: parse, size, nooks, seal count and pip matching, budget, roles, base-kit reachability BFS (every seal, then the exit; no softlocks). Fallback ids are warnings.
- `npm run levels:preview <id>` → `artifacts/levels/<id>.png`. **Open it** (hard rule 4). It should read like a densely illustrated card, not a grid of floating bars.
- Play: `npm run dev`, `?card=<id>`; `?overview` shows the whole card; `?hitboxes`.

## Suit streams: order of work
Author **small to large: 2 → 10**, and review each level's preview and an in-game snap before starting the next. The first level sets your biome's look; get it right before breadth.

## Checklist
- [ ] Interior size exact; nooks clear; only known glyphs and legend letters
- [ ] Exactly N seals (rank 6: 3 on Pip-Bearers; rank 9: all nests), each near its pip spot
- [ ] Setup matches the rank (BIBLE §6.1); budget within ±15%; only allowed roles
- [ ] Carved from mass; walls ≥ 2 thick; every platform supported; backwall everywhere but `:`
- [ ] A landmark, ≥ 1 prop cluster per room, 1 secret
- [ ] Biome mechanic taught safely, then used with stakes
- [ ] `levels:check` green (beatable with the base kit)
- [ ] Preview PNG opened and judged "full, not floaty"
- [ ] Played start to finish: in the target time, and fun
