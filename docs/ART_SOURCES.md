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
| *Pixel Fantasy Caves 1.0* (`pixel-fantasy-caves/`) | Personal and commercial use (the user, 2026-12-04; no file in the zip) | A 16 px cave tileset (`mainlev_build.png`, rock, wood beams, brick), 5 parallax backgrounds (960×480), 2 prop sheets; PSDs |
| Eder Muniz, *Free Pixel Art Forest* (`free-pixel-art-forest/`, added 2026-12-04) | Commercial use and edits OK; **credit**; **no redistribution of the files** | A dark, misty forest parallax: 12 layers at 928×793 (sky, canopy, 3 tree depths, foreground bushes and grass, ground) plus 2 god-ray "Lights" layers, 1–13 colours each; flattened preview; PSD |
| Vicente Nitti, *Glacial Mountains* (`glacial-mountains/`, added 2026-12-04) | **CC BY 4.0** (credit) | A parallax set at 384×216: sky, far clouds, three mid cloud bands, a lone cloud, snowy peaks (normal and lightened), 1–7 colours each; flattened 384×216; PSD |

## 2. What could become what (starting suggestions; each stream decides)

| SPADE need | Best sources |
|---|---|
| **Nil** (32×40, hooded anti-hero) | Redraw at our size; influences: Gothicvania Cemetery hero (motion, cloak), death (hood), Terrible Knight (blade arcs) |
| ♣ Lanternroot Hollows tiles and backdrops | Pixel Fantasy Caves (16 px tiles, 4 cave layers), Gothicvania caverns; remap to `CLUBS` |
| ♣ enemies (light creatures) | flying-eye-demon (Wisp), Fire-Skull (Glowmite / Wisp glow), Ghost-Files (Lantern Monk robe reference); the effects packs for glows |
| ♠ Pale Firmament | **Glacial Mountains** cloud bands, lone cloud and sky remapped to the pale `SPADES` greys and violets (an overcast cloud sea); Gothicvania Cemetery and Gothic-Horror for gothic structure, remapped pale; death (Scythe Acolyte, Hollow Reaper), ghost / enemy-ghost (Wraith), crow (shade crows), skeleton (Inkling reference) |
| ♦ Crimson Weald | **Free Pixel Art Forest** backdrops remapped to `DIAMONDS` maroons (canopy, trunk depths, the god-ray layers as additive light shafts, foreground bushes at ≈ 1.3 scroll); HauntedForest and Gothic-Castle tiles; Terrible Knight (Squire, Shieldbearer, Knight-Errant), Nightmare (Lancer charge), werewolf / Hell-Hound (Brute reference) |
| ♥ Ember Peaks | **Glacial Mountains** peaks and cloud bands remapped to the `HEARTS` sunset ramps (also the ♥ sanctum's terrace above the clouds); Mountain Dusk (sunset layers), Rocky Pass, Rocky-Tileset; flying-bird, crow (Harpy, War Hawk), the dragon boss (Ember Wyvern, Storm Roc reference) |
| Courts | Gothic-Castle and Old-dark-Castle interiors (throne rooms); Terrible Knight, Ogre, demon as Knave / Sovereign references |
| Void and the God | Living-Tissue and Gothic-Horror (remapped violet), demon, Ghost, Hell-Beast; vortex, nebula, midnight, felspell effects |
| Shop and sanctum | treasure-hoard (chest, gold), gems (seals, coins), night-town (lanterns); fountain and tent are drawn new |
| Weapons and icons | Gothicvania fantasy weapons set, dagger (Maul, Rapier, Darts references and icons) |
| VFX | Explosion Pack 1 and Explosions and Magic (hits, deaths, Maul slam, Ra blast); Free Pixel Effects (Valkyrie, Zeus bolt, Achilles shield, Prism Reel shards, Void effects) |
| Table | Nothing needed: the table is the demo's 3D scene |

**Backdrop sizing:** the view is 640×360 and sprites are never scaled at runtime. Glacial Mountains layers are 216 px tall, so `art:build` (or a hand edit) extends each layer (sky gradient above, cloud sea below) and repeats it horizontally instead of scaling; Forest layers (793 px tall) are cropped, or used whole on tall cards.

## 3. Provenance (one row per shipped asset made from a pack)

| Source file | Output | Changes | License |
|---|---|---|---|
| Pixel Fantasy Caves `background1.png` + `background2.png` + `background3.png` (composited back to front) | `assets/core/atlas/core-clubs-far.png` (♣ far, scroll 0.1) | `art:build` (`tools/art/kit.ts`, spec `assets/core/kit.ts`): 1-bit alpha, recoloured by luminance onto `CLUBS` void 1–3 (fogged, low contrast), mirrored to 1920×480 so it wraps seamlessly, 70 moss/biolume pinpricks added | The user's terms (personal and commercial) |
| Pixel Fantasy Caves `background4b.png` | `core-clubs-mid.png` (scroll 0.3) | Luminance onto void 0–3 + stone 0, mirrored, 18 biolume pinpricks | The user's terms |
| Pixel Fantasy Caves `background4a.png` | `core-clubs-near.png` (scroll 0.6) | Luminance onto void 0–2 + stone 0 (darkest plane before gameplay), mirrored | The user's terms |
| Gothicvania `caverns-files-web/layers/tiles.png` (**reference only**) | `core-clubs-tiles.png` (47-blob), `core-clubs-mech.png` (mechanics + backwall) | Painted from the `CLUBS` ramps by `tools/art/kit.ts` after the caverns look (cobbled rims, a quiet dark interior); moss lip, crystal spikes, root planks, glow mushrooms and the stratified backwall are SPADE's own. No pixels copied | CC0 |
| Pixel Fantasy Caves `props1/2.png`, Gothicvania night-town lanterns (**reference only**) | `core-clubs-decor.png`, `core-clubs-props.png` (grids in `assets/core/grids/`) | Drawn new as letter art (moss tufts, glow mushrooms, crystals, roots; the lantern and the glowbloom) | — |
| (none) | `core-clubs-fg.png` (foreground roots, scroll 1.3) | Generated by `tools/art/kit.ts` ('roots') | — |
| Gothicvania Ghost and death (reaper) robes (**reference only**: drape, hood) | `core-lantern-monk.png` (32×40, 21 frames; grid `assets/core/grids/core-lantern-monk.grid.ts`) | Redrawn at our size: letter-art body, staff, chain and lantern placed per frame; 16 colours (`CLUBS` + glint). No pixels copied | CC0 |
| (none) | `core-lantern-orb.png` (12×12, 7 frames) | Drawn new | — |
| Pixel Fantasy Caves `background1.png` + `background2.png` + `background3.png` | `assets/clubs/atlas/clubs-far.png` (♣ far, scroll 0.1; CLUBS stream) | `art:build` (spec `assets/clubs/kit.ts`): luminance onto void 2–3 + stone 0 (either side of the fog), mirrored, 90 moss/biolume pinpricks | The user's terms |
| Pixel Fantasy Caves `background4b.png` | `clubs-mid.png` (scroll 0.3) | Luminance onto void 1–3 + stone 0–1, mirrored, 14 amber and biolume pinpricks (distant lanterns) | The user's terms |
| Pixel Fantasy Caves `background4a.png` | `clubs-near.png` (scroll 0.6) | Luminance onto void 0–3 (the darkest plane), mirrored | The user's terms |
| Gothicvania `caverns-files-web/layers/tiles.png` (**reference only**) | `clubs-tiles.png` (47-blob), `clubs-mech.png` (mechanics + backwall) | Painted from the `CLUBS` ramps by `tools/art/kit.ts` (darker interior, lip-less backwall, seed 26). No pixels copied | CC0 |
| (none) | `clubs-fg.png` (foreground roots, scroll 1.3) | Generated by `tools/art/kit.ts` ('roots') | — |
| Ansimuz Fire-Skull (**reference only**: the glow) | `clubs-glowmite.png` (16×12, 15 frames; grid `assets/clubs/grids/clubs-glowmite.grid.ts`) | Drawn new as letter art: a teal mite with cyan glow-spots and an amber eye. No pixels copied | CC0 |
| Glacial Mountains `cloud_lonely`, `clouds_bg`, `clouds_mg_3`, `clouds_mg_2`, `clouds_mg_1`; Gothicvania Cemetery `background.png` (the moon in its whirl); Gothicvania Day-Platformer `clouds.png` | `assets/spades/atlas/spades-far.png` (♠ far, scroll 0.1; SPADES stream) | `art:build` (`assets/spades/backdrops.ts`, run by `assets/spades/kit.ts`): every source colour remapped one-to-one onto `SPADES` sky, cloud and pearl; stamped at 1× over a painted dithered sky; bands tiled sideways and stacked, the whirl's darker tones cut nearer the sun, the lone cloud placed 3× (once mirrored) | CC BY 4.0 (credit, §4); CC0 |
| Gothicvania Gothic-Horror `clouds.png`; Glacial Mountains `clouds_mg_1_lightened` | `spades-mid.png` (scroll 0.3) | Remapped one-to-one (cloud greys, pearl crowns), Gothic-Horror's sky flood-cut away, tiled ×3; the Glacial band mirrored in front; the floating isles and ruins painted new | CC0; CC BY 4.0 |
| Gothicvania Cemetery `graveyard.png`; Glacial Mountains `clouds_mg_2`, `clouds_mg_1` | `spades-near.png` (scroll 0.6) | The graveyard remapped to grey-violet silhouettes, stamped twice (once mirrored), its ends sloped into the cloud; the bands mirrored and shaded to cloud 0–2; belfry frames, the spire and the grave cross painted new | CC0; CC BY 4.0 |
| (none) | `spades-fg.png`, `spades-cloud-tiles.png`, `spades-cloud-mech.png`, `spades-decor.png`, `spades-props.png` | Painted new from the `SPADES` ramps (`assets/spades/tiles.ts`, `backdrops.ts`, grids in `assets/spades/grids/`) | — |
| SpriteCook (Nano Banana 2.1) pose sheets `assets/court/source/king-{pale-throne,iron-oak,beneath}.poses.png`, generated for the user (asset ids and hashes in `spritecook-assets.json`) | `assets/court/atlas/court-king-{pale-throne,iron-oak,beneath}.png` (BOSSES) | `art:build` via `assets/court/gen/` (`poses.ts`, `kingArt.ts`, `kings.ts`): white keyed off, 3×3 box-downsampled, quantised (OKLab) onto the suit's ramps (`SPADES`, `DIAMONDS`, `CLUBS`, ≤ 16 colours with the glint and the rim), small pose fixes, every clip built from the 9 key poses (breath, float, settle, glint, phase-2 rim, dissolve) | The user's SpriteCook account (generated for them) |

## 4. Credits owed (UIAUDIO's `credits` overlay lists these once their art ships)

| Pack | Credit line | Terms |
|---|---|---|
| Free Pixel Art Forest | "Free Pixel Art Forest" by Eder Muniz | Credit required; the files may never be redistributed, even modified (keep this repo private) |
| Glacial Mountains | "Glacial Mountains: Parallax Background" by Vicente Nitti (@vnitti), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), modified: recoloured and extended | Credit, link the license, say it was changed |
| Ansimuz packs, Free Pixel Effects, Pixel Fantasy Caves | Optional (CC0, public domain, the user's terms) | A thank-you line is welcome |
