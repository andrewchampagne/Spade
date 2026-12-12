---
name: spade-pixel-art
description: How to make and review SPADE's 16-bit pixel art — the 640×360 grid and 16 px tiles, palettes from src/content/palettes.ts, silhouette-first readability (Hollow Knight, a shade darker), outlines, colour and frame budgets, the grid sprite format and art:build, generated tilesets and backdrops, importing and remapping the sample packs in assets/source, and the review checklist. Use before drawing, generating, importing or reviewing any sprite, tileset, backdrop, icon, card face or VFX.
---

# SPADE pixel art

**Simple, pretty, readable** (BIBLE §1.2, the user's Phase 1 note). Hollow Knight's mood a shade darker, a splash of Hades colour, 16-bit discipline. Clean beats busy. BIBLE = `DESIGN_BIBLE.md`, ARCH = `ARCHITECTURE.md`.

## Read first
- BIBLE §1.3 (the 16-bit discipline), §2.1 (Nil), §12 (your biome's mood, layers, mechanics; §12.7 readability), §13 (enemy sizes and looks), §8.1/§9.2 (icon sizes).
- ARCH §7 (grid, layers), §8 (pipeline: grids, `art:build`, `remap`, `art:sheet`).
- Colours: `src/content/palettes.ts` and `docs/art/palettes.png`. Use only your biome's ramps + `UNIVERSAL` (Nil uses `NIL`).

## The grid
- Everything is drawn for **640×360**, scaled by whole numbers. **No mixels**: never draw art at one scale and display it at another; no runtime sprite rotation or scaling (VFX excepted).
- Tiles are 16×16. Nil's frame is 32×40 (hitbox 11×21). Enemy sizes by class: S ≤ 16 px, M 24–40, L 48–80, XL ≥ 96 (largest body dimension).
- Card faces 126×176; boon icons 24×32; ware icons 24×24; HUD hearts 9×8.

## Silhouette first
1. Block the silhouette in one dark colour. It must read at 1× on mid-grey and on your biome's backwall: what is it, which way does it face, where is the weapon?
2. Add **2–4 bright features** only: a mask, eyes, a lantern, a blade edge, a sigil. Hollow Knight look: dark bodies, few bright accents.
3. Every enemy has an emissive accent (drawn as a separate glow sprite, additive) or a rim light. Attacks carry a `#fff4c8` glint on the attacking part during the windup.
4. Shade with 2–3 steps of one ramp. Light from above-front. **No dithering on bodies**; no pillow shading.
5. Outlines: selective 1 px in the sprite's own darkest ramp colour; drop it on lit edges where the rim reads. Never pure black on a lit sprite.

## Budgets
- Colours: enemies ≤ 12, Nil and bosses ≤ 16, outline included.
- Frames: Nil per BIBLE §2.1 (each weapon's attack clips live in its `nilSheet`). Enemies idle 2–4, move 4–6, windup 2, attack 2–3, hurt 1, death 4.
- Smallest readable feature 2 px (a glinting eye may be 1 px).

## Making art
- **Hand-drawn sprites:** `assets/<pack>/grids/<sheet>.grid.ts`: a palette (index 0 = transparent) and rows of base-36 indices per frame (ARCH §8). `npm run art:build` writes the atlas; sheet keys are prefixed with the pack (`clubs-glowmite`).
- **Tilesets:** the 47-blob painter, fed with your terrain ramps: a readable top edge (moss, snow, cloud lip), darker interior, a backwall 2–3 steps darker and lower in contrast than terrain. Free levels sit in a 2-tile bound drawn as the biome's deep bedrock (not gilt); their exit is the index gate (the card's rank over suit carved as a 3×4-tile standing doorway; skin `exit`). Only RULES keeps the gilt card frame (the shop, Void and God hide it and draw their own edges).
- **Backdrops:** silhouette generators (stalactite curtains, cloud banks, tree lines, ridges), 3–4 layers, each fogged toward the biome fog: far layers low contrast, near layers darker. Gameplay is always the nearest, highest-contrast plane.
- **Light:** the darkness layer + dithered light pools; glows additive. Don't bake lighting into tiles.
- **The sample packs** (the user's choice; `assets/source/`, uses in `docs/ART_SOURCES.md` §2): take influence and use. `npm run remap -- <src> <palette> <out>` onto your ramps, then **edit** (silhouette, accessories, faces) so it is SPADE's own; art at the wrong size is redrawn at ours with the pack as reference. Skip the off-style sets (Warped, TinyRPG, sunny-*). Credit-required packs (Forest, Glacial Mountains): add their line to `docs/ART_SOURCES.md` §4. Add a provenance row to `docs/ART_SOURCES.md` §3. Never ship an unaltered import.

## Review (hard rule 4: look at it)
`npm run art:sheet <sheet>` → `artifacts/sheets/<sheet>.png` (×4, on grey and on the backwall). Open it. Then snap it in a level (`?card=<id>`) and open that too. A green test is not an art review.

## Checklist
- [ ] Reads as itself in silhouette at 1×, on grey and on the biome backwall
- [ ] 3:1 contrast against the mid terrain colour and the backwall
- [ ] Bright accents limited to a few features; emissive glow or rim present
- [ ] Windup frames show the `#fff4c8` glint on the attacking part
- [ ] Only biome ramps + `UNIVERSAL` colours; within the colour budget
- [ ] 1-px selective outline in the sprite's own darkest colour; no body dithering
- [ ] Size class right; feet on the bottom pixel row of the frame
- [ ] Frame count within budget; motion reads without scaling or rotation
- [ ] Imports remapped, edited and logged in `ART_SOURCES.md`
- [ ] Sheet PNG and an in-level snap opened and judged: simple, pretty, readable
