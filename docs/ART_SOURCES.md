# Art sources and provenance

**The user's decision (2026-12-03, after Phase 1's sign-off):** SPADE takes influence from, and uses, **the sample packs the user provided**, not "bedrock io". Their words are in `docs/reference/ORIGINAL_PROMPT.md` §7. The packs are unpacked, untouched, in `assets/source/` (see its README).

How they are used (`ARCHITECTURE.md` §8, the `spade-pixel-art` skill):
- **Use:** a sprite, tile, backdrop or effect is imported with `npm run remap` onto SPADE's palettes (`src/content/palettes.ts`), then edited by hand (silhouette, accessories, faces) so it reads as SPADE's own.
- **Influence:** where a pack's art is the wrong size for our grid (DESIGN_BIBLE §1.3, §12.7 size classes) it is **redrawn at our size** using the pack as reference. Never scaled at runtime.
- **Off-style parts are not used:** the sci-fi *Warped* set, the top-down *TinyRPG* set and the cute *Misc/sunny-** characters don't fit the Hollow Knight-dark look.
- If a remap reads badly in a biome palette, propose a ramp tweak to the user rather than shipping off-palette art.

## 1. Inventory (`assets/source/`)

| Pack (folder) | License | Contents |
|---|---|---|
| Ansimuz *Legacy Collection* (`ansimuz-legacy-collection/`, ~1,970 files) | CC0 | **Gothicvania characters:** Terrible Knight (atlas), death (reaper, 32×48), Ghost (64×80), Fire-Skull, Hell-Hound (64×48), Hell-Beast, Nightmare (horse), Ogre (144×80), crow (48×48), flying-bird, flying-eye-demon (48×48), demon, enemy-ghost, mutant-toad, meerman, werewolf, a dragon boss, Bridge Heroine, Dancing Girl. **Gothicvania environments:** caverns (tiles + back walls), HauntedForest, Mountain Dusk (3 versions, 240 px-tall layers), Rocky Pass, Rocky-Tileset, Gothic-Castle, Old-dark-Castle, Gothic-Horror, mist-forest, night-town, lava, ships-graveyard, treasure-hoard, Underwater, Living-Tissue, modular and grunge tilesets. **Gothicvania misc:** fantasy weapons set, dagger, enemy projectiles, rock textures. **Explosions and Magic:** enemy death, explosions a–g, ground explosion, hit, water splash, Grotto FX, Warped shooting FX. **Misc:** gems, colorful tileset. Off-style (not used): Warped, TinyRPG, sunny-* |
| *Gothicvania Cemetery* (`gothicvania-cemetery/`) | CC0 | Hero (160×90 frames: idle, run, jump, attack, crouch, hurt, death), enemies ghost (37×65), skeleton (44×52, walk and rise), hell-gato, enemy death; cemetery tileset (448×160), graveyard and mountains backgrounds, sliced objects; PSDs; a small Phaser demo |
| Ansimuz *Explosion Pack 1* (`ansimuz-explosion-pack-1/`) | CC0 | Explosions 1-a … 1-g (frames and sheets), bonus explosion-b, a water-blob magic effect |
| *Free Pixel Effects Pack* (`free-pixel-effects/`) | Public domain | 20 effect sheets at 100×100 frames: magic spell, magic8, blue fire, casting, magicka hit, flamelash, firespin, protection circle, bright fire, weapon hit, fire, nebula, vortex, phantom, loading, sunburn, felspell, midnight, freezing, magic bubbles |
| *Pixel Fantasy Caves 1.0* (`pixel-fantasy-caves/`) | **Not in the zip: ask the user** | A 16 px cave tileset (`mainlev_build.png`, rock, wood beams, brick), 5 parallax backgrounds (960×480), 2 prop sheets; PSDs |

## 2. What could become what (starting suggestions; each stream decides)

| SPADE need | Best sources |
|---|---|
| **Nil** (32×40, hooded anti-hero) | Redraw at our size; influences: Gothicvania Cemetery hero (motion, cloak), death (hood), Terrible Knight (blade arcs) |
| ♣ Lanternroot Hollows tiles and backdrops | Pixel Fantasy Caves (16 px tiles, 4 cave layers), Gothicvania caverns; remap to `CLUBS` |
| ♣ enemies (light creatures) | flying-eye-demon (Wisp), Fire-Skull (Glowmite / Wisp glow), Ghost-Files (Lantern Monk robe reference); the effects packs for glows |
| ♠ Pale Firmament | Gothicvania Cemetery and Gothic-Horror for gothic structure, remapped pale; death (Scythe Acolyte, Hollow Reaper), ghost / enemy-ghost (Wraith), crow (shade crows), skeleton (Inkling reference) |
| ♦ Crimson Weald | HauntedForest and Gothic-Castle tiles; Terrible Knight (Squire, Shieldbearer, Knight-Errant), Nightmare (Lancer charge), werewolf / Hell-Hound (Brute reference) |
| ♥ Ember Peaks | Mountain Dusk (sunset layers), Rocky Pass, Rocky-Tileset; flying-bird, crow (Harpy, War Hawk), the dragon boss (Ember Wyvern, Storm Roc reference) |
| Courts | Gothic-Castle and Old-dark-Castle interiors (throne rooms); Terrible Knight, Ogre, demon as Knave / Sovereign references |
| Void and the God | Living-Tissue and Gothic-Horror (remapped violet), demon, Ghost, Hell-Beast; vortex, nebula, midnight, felspell effects |
| Shop and sanctum | treasure-hoard (chest, gold), gems (seals, coins), night-town (lanterns); fountain and tent are drawn new |
| Weapons and icons | Gothicvania fantasy weapons set, dagger (Maul, Rapier, Darts references and icons) |
| VFX | Explosion Pack 1 and Explosions and Magic (hits, deaths, Maul slam, Ra blast); Free Pixel Effects (Valkyrie, Zeus bolt, Achilles shield, Prism Reel shards, Void effects) |
| Table | Nothing needed: the table is the demo's 3D scene |

## 3. Provenance (one row per shipped asset made from a pack)

| Source file | Output | Changes | License |
|---|---|---|---|
