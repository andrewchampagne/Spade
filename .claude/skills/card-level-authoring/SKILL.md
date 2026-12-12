---
name: card-level-authoring
description: How to author SPADE's levels, free-form and themed per card — the two layouts (free for number cards, courts and the Ace sanctum; card layout for the shop, Void, God and RULES, all but RULES frameless), the LevelDef format and glyphs (S start, E index-gate exit, P seals), size buckets, shape archetypes and the theme rules, rolled mob slots and threat budgets, the seal spread rule, the nine rank setups, the "full, not floaty" Hollow Knight rules, levels:check and levels:preview --seed, and the review checklist. Use before writing or changing any src/content/*/levels/*.ts file, or the level builder, roll and validator.
---

# Level authoring

Every card is a place. Levels are no longer bounded by a card (the user, 2026-12-04, `docs/reference/ORIGINAL_PROMPT.md` §9), but the deck feel stays: you dive into the card, rank = scale and setup, suit = biome and creatures, N pip seals, the corner index carved as the exit gate. The user: "levels appear full … very similar to hollow knight", "fun to play … simple and smooth". BIBLE = `DESIGN_BIBLE.md`, ARCH = `ARCHITECTURE.md`.

## Read first
BIBLE §5 (layouts, buckets, S/E, seals, themes, full rules), §6 (setups, budgets, objective kit), §1.2, §3.1 (jump envelope), §12 (your mechanics), §13.1 (role costs, mob slots). ARCH §5. `src/schema/level.ts`.

## Two layouts (`LevelDef.layout`, default by kind)
- **`free`** (2–10, J/Q/K, A): any rectangle (rows equal; pad with `#`), wrapped in a 2-tile bedrock bound. Carve the shape from solid mass.
- **`card`** (Jokers, Void, God, RULES): unchanged: exactly the card's interior, gilt frame (hidden in the shop, Void and God: the user, 2026-12-12), corner nooks (top-left drop-in, bottom-right exit) left `.`; `S`/`E` are errors.

## Free format
- `S` = start: Nil drops in through card dust onto the first floor at or below it.
- `E` = exit: bottom-centre of a 3×4 doorway, the **index gate** (rank over suit). Its 12 cells air, the 3 under it floor; nothing is carved for you. One `S`, one `E`.
- `P` = pip seal. Other letters → `legend` (`entities` for props; `arenas` for waves).
- **Buckets** (grid w×h max; air cells = not `#`/`%`): 2–4 48×36, 250–650 · 5–7 72×48, 650–1100 · 8–10 96×60, 1100–1700 · J/Q/K 80×48, 700–1400 · A 48×36, 250–650. Min 20×12; higher ranks toward the top. View: 40×22.5 tiles.
- `shape` (number levels): `hollow` `shaft` `gallery` `tower` `warren` `loop` `fork` `terraces` `islands` `hub` (BIBLE §5.5).

## Themes (your suit invents its nine)
- ≥ 6 shapes across 2–10, never the same on consecutive ranks.
- Each level: a name, a **landmark**, **one signature feature** from your kit used freshly; both in `notes`.
- Only your suit's creatures (+ framework entities). The setup is *what*, the shape is *where*.
- Reuse kits, props, tiles and room chunks freely.

## Mob slots and the roll
- `mob` with `role` (`'crawler'` or `'crawler|flitter'`) and `chance` (default 1). Waves: `{ enemy: 'mob', role, chance, x, y }`. Other props pass through.
- At build a seeded stream picks the suit's enemy per slot: same seed, same level; `?seed=` replays it.
- **≥ half the enemies from slots.** Fixed ids only for set pieces (the Monk on its perch, an Elite, a gate Warden). Bearer slots chance 1. Roles introduced by the rank.
- Budget `4 + 3(r−2)` over seeds 1–32: mean ±15%, every roll ±35%. Optional slots (`chance` < 1) widen the spread: keep them few or cheap.

## Authoring order
1. Pick the shape, landmark and signature feature.
2. Solid mass; carve the route from `S` to `E`: rooms, shafts, tunnels; walls and floors ≥ 2.
3. N seals: ≥ 5 tiles apart, none within 6 of `S`, on or just off the route.
4. The rank's set piece (BIBLE §6.1).
5. Support every platform (wall, chain, pillar, ruin, branch).
6. Teach the mechanic safely, then with stakes.
7. Mob slots, then set pieces, inside the budget.
8. Dress: a prop cluster per room, 1 secret (`%`), 0–2 urns; the gate visible or signposted.
9. `levels:check`, `levels:preview`, play it.

## Fun-first
Hit the target time (BIBLE §6.1); cut plain walking. Hazards glow; the route reads. No blind drops onto hazards; windups seen. Let a skilled player chain jumps, pogoes and kills. Envelope: rise ≤ 4, gaps ≤ 6; ranks 2–4 no precise jumps.

## Tools
- `npm run levels:check [id…]`: layout, bucket, S/E, seal count and spread, shape, roles, mob share, rolled budget, suit variety, base-kit reachability (every seal, then the exit; no softlocks).
- `npm run levels:preview <id> [--seed n]` → `artifacts/levels/<id>.png` (rolled mobs ringed). **Open it** (hard rule 4); try a few seeds.
- Play: `npm run dev`, `?card=<id>&seed=n`; `?overview`; `?hitboxes`.

Suit streams: author **2 → 10**, reviewing each preview and snap before the next.

## Checklist
- [ ] Layout right; bucket size and air; one `S`, one `E` with a clear, floored doorway
- [ ] `shape` set; suit variety holds; landmark and signature feature in `notes`
- [ ] N seals spread (rank 6: 3 Pip-Bearers; rank 9: nests)
- [ ] Setup matches the rank; roles allowed; ≥ half from mob slots; budget green over seeds
- [ ] Carved from mass; walls ≥ 2; platforms supported; backwall but `:`
- [ ] ≥ 1 prop cluster per room, 1 secret
- [ ] `levels:check` green; previews opened (2–3 seeds), "full, not floaty"
- [ ] Played start to finish: in time, and fun
