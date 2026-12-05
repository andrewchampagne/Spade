# SPADE v2: Master Plan

> **Status: approved by the user on 2026-12-03. This is the plan every session follows.** The locked decisions change only with the user's explicit OK. v1 (`D:\ProductionLevelProducts\Spade`) and the demo (`C:\dev\Spade`) are read-only references: port from them, never edit them.

## Context

SPADE is a card-deck roguelike platformer. A physics-driven 3D deck on a candlelit table is the main menu. Every card drawn is a hand-built 2D level in 16-bit pixel art: Hollow Knight's mood, made a little darker, with a splash of Hades. *(Amended 2026-12-04 by the user, `ORIGINAL_PROMPT.md` §9: levels are free-form and themed per card, no longer card-shaped; the deck-of-cards feel stays.)*

**Why a v2.** v1 (`D:\ProductionLevelProducts\Spade`) collapsed under its own weight:
- About 600 KB of specs: a 152 KB bible, a 143 KB architecture doc and 260 KB of briefs. Every session burned its context just reading them.
- Custom engine work ate Phase 2: an 18-layer pixel renderer, a procedural sprite DSL, a font baker and an art linter, about 5,500 lines.
- After 6 sessions there was still no playable level.

The user now wants it **simple and sleek**, built in 4 phases. Each phase is a fresh Opus 5.5 Max conversation that gets its context only from files.

**What carries over.**
- The demo's shuffle scene (`C:\dev\Spade`), which the user loves.
- v1's good design content: rosters, bosses, the God of Spades, numbers, palettes.
- v1's pixel-table post effect.

**What doesn't.** v1's machinery and the meta systems nobody asked for.

**This plan is authoritative.** Saved as `docs/MASTER_PLAN.md`, it is the plan every later session follows. v1 and the demo are read-only references.

### Decisions taken in this session (from the user)
- **Bedrock io:** the user will place its graphics in `Spade_v2/assets/source/bedrock/`. We recolor and edit them so the game is its own.
  - **Amended by the user (2026-12-03, after Phase 1): bedrock io is dropped.** SPADE takes influence from and uses the user's sample packs, unpacked in `assets/source/` (`docs/ART_SOURCES.md`, `docs/reference/ORIGINAL_PROMPT.md` §7).
- **Void hand: "just 3 void bosses".** Read as a **4-card Void hand**: Bishop, Cultist and Horror in a hidden random order, then the God of Spades. *(If the user meant six bosses, only the VOID stream's scope changes.)*
- **Phase 3:** **8 parallel streams.**
- **Save:** in memory, as the user said. A localStorage adapter sits behind `?save=local` for testing, and a later login swaps the adapter. *Consequence:* with the in-memory default, every page reload is a fresh profile, so the RULES card shows again. That is expected until login exists.

---

## Phase 0 handoff package (written 2026-12-03)

Written into `D:\ProductionLevelProducts\Spade_v2` at the end of the planning conversation. No code and no git; Phase 1 runs `git init`. **The four core files live at the repo root, as the user named them in v1:** `CLAUDE.md`, `PROGRESS.md`, `DESIGN_BIBLE.md` and `ARCHITECTURE.md`. Phase 1 writes the last two.

| File | Content |
|---|---|
| `CLAUDE.md` | Bootstrap: what SPADE is (5 lines), the read order, the 6 hard rules, the progress protocol. Phase 1 rewrites it as the final version. |
| `PROGRESS.md` | Seed: protocol, Handoff block pointing to P1-T01, phase table, decisions log (this session's decisions). |
| `docs/MASTER_PLAN.md` | This plan, cleaned up. |
| `docs/phases/PHASE_1.md` | Full Phase 1 brief (tasks and done-checks below). |
| `docs/KICKOFFS.md` | Copy-paste first messages for every session (Phase 1, 2, each of the 8 streams, Phase 4, "continue" parts). |
| `docs/reference/ORIGINAL_PROMPT.md` | The user's words verbatim: the v2 prompt, this session's message, the 3 Q&A answers, and a pointer to v1's original prompt. |
| `docs/reference/SHUFFLE_SCENE.md` | Copied from v1 (the demo's handoff brief). |
| `docs/reference/DEMO_FACTS.md` | Copied from v1 (demo numbers, already extracted). |
| `docs/reference/V1_LESSONS.md` | New, about 3 KB: what went wrong and the anti-goals (see the end of this plan). |
| `data/boons.csv` | Copied from v1 (13 boons). |
| `assets/source/bedrock/README.md` | "Drop bedrock io files and their LICENSE here." *(Replaced by `assets/source/README.md` and the sample packs.)* |

---

## Locked decisions

Phase 1 expands these into the spec. It does not re-decide them.

### 1. Stack: web game, desktop-first, Tauri exe at the end
- **Why web.** The demo's table (three.js + Rapier) is the part the user loves. Godot, Unity or Unreal would mean rebuilding it. The demo's proven platformer sim and v1's pixel-table post are also TypeScript, ready to port.
- **Pinned set:** the demo's working versions plus Phaser. Phase 1 verifies they install.

| Package | Version |
|---|---|
| vite | 8.4.1 |
| typescript | 6.0.3 |
| vitest | 5.1.2 |
| @playwright/test | 1.65.2 |
| three | 0.187.0 |
| @dimforge/rapier3d-simd-compat | 0.21.0 |
| postprocessing | 6.39.6 |
| simplex-noise | 4.0.3 |
| preact | 11.2.0 |
| @preact/signals | 2.11.4 |
| **phaser** | **3.90.0** (final v3, best documented) |
| Dev tooling (v1's working pins) | eslint 10.16.0, typescript-eslint 8.74.0, tsx 4.23.15, @types/three 0.187.0, @types/node 24.19.4, pngjs 7.0.0, @types/pngjs 6.0.5 |
| Fonts | @fontsource/jacquarda-bastarda-9, pixelify-sans and silkscreen, all 5.3.0 |

- **Version constraints carried from v1:**
  - three must stay below 0.188 (postprocessing 6.39.6).
  - TypeScript must stay below 6.1 (typescript-eslint).
  - @tauri-apps/cli 2.13.0 joins in Phase 4.

- **No Tone.** The demo never imported it.
- **Fonts** (OFL, through @fontsource; no baking):
  - Jacquarda Bastarda 9 for titles
  - Pixelify Sans for body text
  - Silkscreen for the HUD and key prompts
- **Who renders what:**
  - **Table:** three.js + Rapier, ported from the demo.
  - **Levels:** Phaser 3, used as the 2D *view* (tilemaps, sprites, cameras, particles, blend modes, render textures).
  - **Gameplay sim:** our own pure TypeScript at a fixed 120 Hz. This is the demo's proven controller, collision and tilemap code, ported (`C:\dev\Spade\src\sim\platformer\*`).
  - **UI:** a Preact DOM overlay.
  - **Audio:** raw Web Audio.
  - **Desktop:** Tauri v2 in Phase 4. Copy `src-tauri` from the demo; it builds offline from its `Cargo.lock`.

### 2. Look: 16-bit art discipline, 32-bit-era presentation
- **One pixel grid: 640×360 internal**, scaled up by whole numbers. That is exactly ×2, ×3, ×4 and ×6 at 720p, 1080p, 1440p and 4K. The table, the levels and the UI all share it. The letterbox is ink `#0d0a10`.
- **Sprite rules:**
  - 16 px tiles.
  - 1-bit sprite alpha.
  - Selective 1 px outlines in the sprite's own darkest colour, never pure black.
  - At most 12 colours per enemy; 16 for Nil and bosses.
  - No dithering on bodies.
  - No runtime rotation or scaling of sprites. VFX are the exception.
- **Presentation:**
  - 3–4 parallax layers, with foreground silhouettes at about 1.3× scroll.
  - Fog gradients.
  - A darkness layer with dithered light pools (a Phaser RenderTexture, MULTIPLY).
  - Additive glow sprites for anything emissive.
  - Ambient particles: spores, ash, embers, petals.
- **Silhouette first.** Like Hollow Knight: dark readable bodies with a few bright features (masks, eyes, lanterns, blades). Enemies must be easy to see:
  - every enemy has a rim light or an emissive accent;
  - every attack shows a `#fff4c8` glint;
  - every windup lasts at least 0.45 s.
- **Mood per biome** (a touch darker than the brief):

| Suit | Biome | Mood |
|---|---|---|
| ♣ | Lanternroot Hollows | Near-black cave with cyan bioluminescence and amber lanterns |
| ♠ | Pale Firmament | Overcast, eerie white cloud terrain with grey-violet shadows; ink-black enemies |
| ♦ | Crimson Weald | Blood-maroon forest, torchlight, steel knights |
| ♥ | Ember Peaks | Sunset sliding into violet dusk; flyers silhouetted against the sky |

  The palettes are v1's (BIBLE §11), reused as they are.

### 3. Levels: free-form and themed per card; the deck feel stays
*Amended 2026-12-04 by the user (`ORIGINAL_PROMPT.md` §9): "i dont like how the layout is bounded by a card", "the level layouts dont have to fit the shape", and "i still want the deck of cards feel". This replaces the 2026-12-03 rule "card-shaped levels, 2 smallest, 11 = full card" (a generated 5:7 gilt frame, corner-index nooks, sizes by a formula, seals at the printed pip spots).*
- **Two layouts.**
  - **Free** (number cards, courts J/Q/K, the Ace sanctum): the author draws any rectangle and carves the shape from solid mass (L, ring, tower, islands…). The builder wraps it in a 2-tile bound of the biome's deep bedrock, not gilt.
  - **Card** (Motley's shop, the 3 Void bosses, the God, RULES; "shop void god and rules keep the card shaped layouts"): unchanged, a fixed size inside the 2-tile gilt card frame with the two corner-index nooks. Joker shop 54×38 landscape, Void and God 70×50 landscape, RULES 27×37 portrait.
- **Sizes grow with rank, in buckets** ("so 2-4 have similar sizes, 5-7 have similar sizes … dont make the sizes insanely egregious"). Grid = the interior, at least 20×12; air = cells not `#` or `%`; both checked by `levels:check`. The view is 40×22.5 tiles.

| Bucket | Cards | Max grid | Air cells |
|---|---|---|---|
| Small | 2, 3, 4 | 48×36 | 250–650 |
| Medium | 5, 6, 7 | 72×48 | 650–1100 |
| Large | 8, 9, 10 | 96×60 | 1100–1700 |
| Court | J, Q, K | 80×48 | 700–1400 |
| Sanctum | A | 48×36 | 250–650 |

- **The deck feel stays.** The table, the shuffle and the draw are untouched ("make sure everything involving the 3d card physics stays the same"). Nil dives *into the card*; its face dithers into the level's miniature and the discard keeps it. Rank = scale and setup; suit = biome and creatures. N pip seals. The exit is the card's corner index carved as a standing doorway, the **index gate**; Nil drops in through card dust at the start. The HUD shows the corner index.
- **Themes per card** ("different shapes, different features … as long as they still belong to their four biomes"): each number level takes a shape archetype (hollow, shaft, gallery, tower, warren, loop, fork, terraces, islands, hub), a landmark and one signature feature from its biome kit; a suit's nine use at least 6 shapes, none on two consecutive ranks. Each suit stream invents its own themes from these rules (`DESIGN_BIBLE.md` §5). Reuse of kits, props and room chunks is welcome.
- **Shared layouts save time.** Aces, Jokers and each court face share one layout across suits, reskinned by the suit's tileset with small variants. That leaves **36 unique number levels**, plus 3 court arenas, 1 sanctum, 1 shop, 1 tutorial, 3 Void arenas and 1 God arena.
- **"Full, not floaty" rules** (v1 §14.2, kept as authoring rules, not lints):
  - Carve rooms out of solid mass; walls at least 2 tiles thick.
  - Every platform is supported (chain, pillar or branch).
  - A backwall sits behind every air tile.
  - At least one prop cluster per room and one secret per level.
  - Every level is beatable with no boons.

### 4. Run structure and flow
```
BOOT → TABLE (shuffle prompt: Riffle R / Wash W / Gather G) → Draw D (first card always flipped by hand)
→ [fresh profile: the RULES card floats onto the deck first → tutorial level] → reveal
→ (holo card? → Prism Reel weapon swap) → dive into the card → level → clear → pull-out → discard toss
→ next card auto-flips (holding Space plays the auto-flip and dive 3× faster) … → deck empty → VOID HAND (3 bosses in a hidden random order)
→ God of Spades → "THE DEALER FALLS"
Death (no Death Defiance) → "THE HOUSE WINS" summary → back to the table, new shuffle.
```
- **Deck:** 52 cards plus 2 Jokers, so 54. RULES is an extra card, shown on a fresh profile only, and it does not count toward n.
- **Order belongs to the sim.** Riffles are Gilbert–Shannon–Reeds; washes are Fisher–Yates; the RNG is seeded. Physics only animates the result.
- **HP tiers:** `tier = floor((n−1)/18)`, where n counts cards drawn. Enemy and court HP is ×1.0, then ×1.5, then ×2.0. Void HP is fixed.
- **Void carry-over:** hearts carry over, and each Void boss win heals +3 hearts.

### 5. What each rank means (number = setup, suit = biome and enemies)
- **Objective on every number card:** break all **N pip seals** (N = rank) to open the exit index gate. Seals are spread through the level (at least 5 tiles apart, none near the start). *(Amended 2026-12-04 by the user, `ORIGINAL_PROMPT.md` §9: was "where that card's printed pips are".)*
- **Threat budget:** `4 + 3·(rank−2)`; with rolled spawns, the mean over seeds within ±15% and every roll within ±35%.
- **Rolled spawns** *(added 2026-12-04 by the user, `ORIGINAL_PROMPT.md` §9: "some randomess … in mob spawns", "Rolled slots")*: authors mark mob slots by role (some optional); each visit the run seed picks which of the suit's creatures fills each slot, and arena waves roll the same way. Set pieces stay fixed. The same seed gives the same level. At least half of a number level's enemies come from slots.

| Rank | Setup | Introduces |
|---|---|---|
| 2 | Pilgrim's Path: gentle route, the biome's traversal mechanic | Crawler |
| 3 | The Ascent: a vertical climb past the seals, then a chute or fall to the exit | Flitter |
| 4 | The Ambush: one seal locks an arena for 2 waves | Ranged |
| 5 | Trapwork: hazard gauntlet | Sentinel |
| 6 | The Hunt: 3 seals carried by fleeing Pip-Bearers | Warden |
| 7 | The Pursuit: a rising threat chases you after the first seal (♣ Rising Dark, ♠ Collapsing Cloudbank, ♦ Wildfire, ♥ Rockslide) | — |
| 8 | The Siege: Brutes and Wardens guard clusters of seals | Brute |
| 9 | The Nest: the seals are nests that keep spawning until broken | — |
| 10 | The Crucible: 3 arena locks, the last against the suit's Elite | Elite |

The objective kit (seal, exit, arena lock and waves, Pip-Bearer, nest, rising threat) is framework code, built once in Phase 2.

### 6. Suits: 7 enemies each (v1 §13, trimmed)

| Role (base HP, size) | ♣ Lanternroot | ♠ Pale Firmament | ♦ Crimson Weald | ♥ Ember Peaks |
|---|---|---|---|---|
| Crawler (20, S) | Glowmite | Inkling (splits) | Squire (buckler) | Cragling |
| Flitter (20, S) | Wisp | Wraith (phases through walls) | War Hawk | Harpy |
| Ranged (30, M) | Lantern Monk | Scythe Acolyte (boomerang scythe) | Longbow Archer | Ember Wyvern |
| Warden (60, M) | Candlewarden | Bell Warden | Shieldbearer | Griffin Guard |
| Brute (80, L) | Quartz Hulk | Scythebearer | Lancer Knight | Thunder Roc |
| Sentinel (40, M) | Prism Sentinel | Gloom Totem | Ballista | Bellows Totem |
| Elite (150, L/XL) | Lantern Revenant | Hollow Reaper | Knight-Errant | Storm Roc (XL) |

- The suit themes follow the user: ♣ light enemies, ♠ dark scythes and wraiths, ♦ knights and archers, ♥ flyers. Large and small enemies are mixed.
- **Traversal mechanics** (v1 §11):
  - ♣: glowbloom light-bridges, bounce mushrooms
  - ♠: dissolving clouds, updrafts, pogo bells
  - ♦: vines, ropes, pendulums
  - ♥: gusts, thermals, crumbling ledges

### 7. Courts: the face sets the mechanic, the suit is cosmetic plus one twist (v1 §15)
- **Jack, the Knave** (300 HP): duelist. Lunge, Feint into card-daggers, and Afterimages in phase 2.
- **Queen, the Matriarch** (360 HP): floats. 3 Wards make her immune; breaking them stuns her. Bullet fans, denial zones, summons.
- **King, the Sovereign** (420 HP): huge. Ground Slam shockwave, Overhead Cleave, Royal Decree (the suit's arena event). His crown can be pogoed.
- **All courts:**
  - HP is multiplied by the tier.
  - A modest 160×5 bar at the top of the screen.
  - Shared boss state machine: intro → weighted attack choice (never the same twice in a row) → windup ≥ 54 ticks → active → punish window. A roar at the phase change; defeat shatters the boss into cards.
- **Suit variants:** the 12 names and signatures in v1 §15.6.
- **Balance note:** the demo's test bot beat the Knave in 16 s. Lengthen recoveries before raising HP.

### 8. Void hand and the God of Spades (v1 §16, trimmed)
- **Void Bishop:** censer smoke that slows, Litany rune rings, Pillars of Judgment, Excommunicate (seals a boon for 8 s). Phase 2 adds healing choir wisps.
- **Void Cultist:** blinks between 4 candles, dagger fans, Tether, a Ritual channel you must burst down.
- **Void Horror:** a background colossus. Eye stalks with shared HP open in windows; tentacles; a gaze beam you hide from behind rising pillars.
- **Each Void boss:** about 900 HP, 2 phases, a modest bar.
- **God of Spades** (about 2,700 HP, 3 phases, wide bar with phase notches):
  - **The Deal:** he draws from a 39-card deck. Each card's suit picks the attack and its rank scales it.
  - **The Flip:** gravity inverts on a warning.
  - **The Last Hand:** floating platforms, a weak point on his hand, and the Ace of Spades sweep.
  - Across the table, the Dealer silhouette is him.
- **Cut from v1:** the 3 invented Void bosses and the Lesser/Ascended forms.

### 9. Nil, controls, weapons, holo
- **Nil** (v1 §2.2): a mysterious anti-hero. Tall, hooded, cracked porcelain half-mask with a spade-shaped eye slit and one ember eye, charcoal cloak with a gilt card-edge lining, a long ash-crimson scarf. Sprite about 32×40; hitbox 11×21. 10 hearts, cap 14.
- **Feel:** v1 §5.2 and the demo's FEEL constants, unchanged: run 9 tiles/s, apex 4.2 tiles in 0.36 s, coyote 0.10 s, buffer 0.12 s, apex hang, jump cut, corner correction, pogo. Hit-stop, shake and knockback per v1 §5.3–5.4.

**Controls**

| Action | Keys |
|---|---|
| Move | A/D or ←/→ |
| Aim (attack direction) | W/S or ↑/↓ |
| Jump | Space; tap again in the air to double jump (Iris) |
| Drop through a platform | S + Space |
| Attack | J or left mouse |
| Dash (Yasuo) | Shift, K or right mouse |
| Valkyrie | Q |
| Zeus (aims at the cursor) | E |
| Ra | R |
| Interact (shop, fountain, chest) | F |
| Drink Invincibility potion | 1 |
| Pause | Esc |
| Run status | Tab |

**Four weapons in total** (the user's "random of the four"):

| Weapon | Behavior |
|---|---|
| ♠ **The Edge** (starting weapon) | Balanced 3-hit blade |
| ♣ **Lantern Maul** | Slow and heavy; staggers, breaks shields, charged slam |
| ♦ **Glasswing Darts** | Ranged fan; melee flick at close range |
| ♥ **Ardent Rapier** | Fast 4-hit chain with a lunge finisher. Keeps v1's "Ardor": every 40 hits heals 1 heart, at most 2 per level |

Numbers are in v1 §6.1–6.2. Every weapon has up and down attacks and pogoes. Resonance and Overflow are cut.

**Holo cards:**
- 20% of 2–10 cards, rolled when the deck is built, so about 7 per run. They shimmer on reveal.
- Before diving, the **Prism Reel** plays: a mystical single-reel "slot" inside a floating prism, about 2.4 s. It always lands on one of the **other 3** weapons, and the old weapon shatters into card shards. *(This reads the user's "change your weapon to a random of the four" as "the weapon always changes". The reel shows all four sigils.)*

### 10. Boons (from `data/boons.csv`; prices from v1 §7.2, average exactly 200)

| Boon | Price | Effect |
|---|---|---|
| Hermes | 100 | +20% move speed |
| Iris | 140 | Double jump |
| Yasuo | 160 | Dash *(name flagged as a trademark risk; ask the user in Phase 1 about "Fūjin")* |
| Fafnir | 120 | Clear gold ×1.4 + 5 |
| Beowulf | 220 | 10% crit: kills non-bosses outright, ×2 damage on bosses |
| Fenrir | 240 | +25% attack speed, +20% damage |
| Loki | 150 | On purchase, a random remaining non-Ace, non-Joker card becomes a Joker |
| Norns | 130 | On purchase, the 3 lowest remaining cards (2–10, J, Q, K) go to the top of the deck |
| Achilles | 180 | 3 s invulnerable when you drop below 20% hearts, once per level |
| Heracles | 230 | +1% damage per second in a level, capped at +50% |
| Valkyrie | 300 | Q, 20 s recharge: a sword from the sky hits 5 times in an area in front of you |
| Zeus | 280 | E, 5 s recharge: a homing bolt that hits twice, passes through walls, targets the enemy nearest the cursor |
| Ra | 350 | R, once per run: kills all non-boss enemies; courts lose 35% HP, Void and God 20% |

Each boon has a unique 24×32 card-style icon showing its CSV rank.

### 11. Joker shop: Motley's carnival tent (landscape)
- **Look:** a jester theme over Hollow Knight melancholy. Harlequin canvas, bells, candle-lit stalls. Motley is a two-faced jester whose head swivels to comedy when you can afford something and tragedy when you can't.
- **Wares** (5 pedestals, each with its own 24×24 icon):

| Ware | Price | Effect |
|---|---|---|
| Heart Tonic | 45 | +3 hearts |
| Heart Vessel | 110 | +1 max heart |
| Strength Draught | 70 | +10% damage for the run, at most 3 |
| Invincibility Potion | 60 | 5 s; carry up to 2; drink with F |
| Death Defiance | 180 | Hold at most 1; revive at 3 hearts with a knockback burst |

- **Boon altar:** 2 random unowned boons at their own prices, plus the **Fool's Fortune** machine.
  - One pull per shop, at the average boon price (computed from the data, so 200).
  - The result is drawn first; then 3 reels stop at 1.6, 2.2 and 2.8 s.
  - Landing on a cheap boon plays a tease, a kazoo and the tragedy face. A good one plays a fanfare.
- **Cut:** Scrying Lens, Haste Elixir, Brute's Brew, the Whetstone (merged into the Strength Draught), and Loki's 5th pedestal.

### 12. Ace sanctum (a Hades-style fountain room)
- Symmetric, no enemies, god-rays, a basin shaped like the suit's pip, its own music.
- **Drinking below max:** heals **5 hearts**, with a deep gulp, a choir swell and a "+5" pop. One use.
- **Drinking at full health:** a **wimpy high slurp and a deflating whistle** with "…already full." The fountain is not used up.
- **Chest:** a gold purse (`80 + 20×tier`) plus one random ware.

### 13. Economy and difficulty
- **One currency: gold.**
  - Number card clear: `5 + 2×rank`.
  - Courts: J 35, Q 40, K 45, each plus 1 heart.
  - Kills: 1 gold, 3 for Elites. Urns: 2–5. Seals: 1 each.
- **Targets** (v1 §8.2): about 600 gold at the first Joker and 1,600–1,900 per run, enough for about 5–6 boons.
- **Pacing:** lose about 0.5–1 heart per number level and 2–3 per court. A winning run takes about 80–100 minutes.
- **Tuning:** Phase 4 tunes with `npm run sim:economy`, a small script.

### 14. Audio
- **Music:** an in-code Web Audio sequencer with a SNES-like voice set (pulse, triangle, saw, noise drums, echo). Songs are pattern data. Direction (v1 §18): Hollow Knight-style chamber exploration, with Hades percussion and plucks in combat.
- **Song list:** table ambience, one theme per biome with an explore and a combat layer, Motley's waltz, the fountain, courts, Void, and the God.
- **SFX:** procedural, ported from the demo's `sfx.ts`, plus a small synth. If real audio files ever arrive, they override cues by id.

### 15. UI and HUD (v1 §19.2, simplified)
- **Layout:**
  - top-left: hearts and gold
  - top-right: card badge ("IV ♣") and "31/54"
  - top-center: boss bar
  - bottom-left: Q/E/R slots with a cooldown sweep, plus the potion count
  - bottom-right: owned boons
- **Style:** the demo's ink brush-sweep caption and card-shaped buttons, redone in pixel fonts. Panels are 9-slice gilt-on-ink.
- **Screens:** pause and settings (volumes, screen shake, fullscreen) and the run summary.

### 16. Cut list (not asked for; never rebuild)
- Umbra and the Inkwell Altar
- Starglass, the Wardrobe and cosmetics
- The Dealer's dialogue system (the silhouette stays)
- Weapon Resonance and Overflow
- The 40-bark requirement
- Lesser and Ascended forms
- The art DSL, the art and palette lints, font baking
- The 18-layer renderer
- Fullness lints, Framework Change Request paperwork
- The table's Altar and Wardrobe props
- v1's fifth weapon, the ♠ Gravewind Scythe. v2 has exactly four weapons; scythes stay as ♠ enemy themes.

---

## Architecture sketch (Phase 1 formalizes in ARCHITECTURE.md)

```
Spade_v2/
  CLAUDE.md  PROGRESS.md  DESIGN_BIBLE.md  ARCHITECTURE.md  package.json  vite.config.ts  tsconfig.json  .claude/{launch.json,skills/}
  data/boons.csv
  docs/ MASTER_PLAN.md  ART_SOURCES.md  KICKOFFS.md  phases/  reference/
  progress/P3-<STREAM>.md          (Phase 3 only)
  assets/ source/<pack>/ (raw imports + LICENSE, never edited)   core/ (Phase 2: Nil, UI kit, table)   <stream>/ (one per Phase 3 stream: clubs/ … uiaudio/)
  src/
    main.ts
    core/      loop (120 Hz fixed + interpolation), rng (seeded streams), events, input, scaler (integer 640×360)
    sim/       PURE TS: deck, run, profile+SaveStore, economy, boons, tiers, combat, platformer/(controller, collide, tilemap), level/(model, objectives)
    schema/    TS types = the data schemas (CardId, LevelDef, EnemyDef, BossDef, BoonDef, WareDef, WeaponDef, RunState, Profile)
    table/     three.js + Rapier scene ported from the demo, plus v1's pixel post; portal dive/pull-out
    level/     Phaser view: LevelScene, tile renderer + autotile, bound/card frame, parallax, light layer, VFX, camera
    ui/        Preact overlay: prompts, HUD, boss bar, shop panel, reels, pause, summary
    audio/     sfx synth, music sequencer
    game/      flow FSM + glue (the only place that knows every system)
    content/   registry.ts + packs: clubs/ spades/ diamonds/ hearts/ court/ void/ bazaar/ uiaudio/ (one folder per Phase 3 stream)
    debug/     URL flags, window.__SPADE__
  tools/       levels-check.ts, levels-preview.ts, art-build.ts (grids → PNG atlas), remap.ts (palette remap), snap.ts (Playwright screenshot), sim-economy.ts
  tests/       unit/ (Vitest: sim, deck, boons, economy, level parse/validate)   e2e/ (Playwright smoke + full-run)
```

- **Sim and view split, kept light.** `src/sim/**` and **every file in `src/content/**` except those named `*.view.ts` or `*.view.tsx`** are pure TypeScript: no Phaser, three, Preact or DOM, and no `Math.random` or `Date.now`. That keeps them testable in Node and deterministic.
  - One file per enemy (`glowmite.ts`) holds both its `brain` (a tick function on plain state) and its `view`, which is plain data (sprite and animation ids). So the whole file is pure.
  - Content that needs Phaser, three or Preact (custom VFX, overlays, a table sequence) goes in a `*.view.ts(x)` file next to it.
- **Seams so Phase 3 never edits the framework.** Phase 2 builds these, then freezes the contracts, not the content:
  - an **overlay registry**: packs register Preact overlays (shop panel, Fool's Fortune, Prism Reel, the HUD skin);
  - a **cue and song registry**: packs register sfx cues and sequencer songs by id;
  - **weapon behaviors**: a `WeaponDef` holds data plus optional pure hooks, so new weapons need no combat-sim edits;
  - a **table-sequence hook**: the Void hand deal and the God reveal are registered by VOID and played by the table;
  - **card-face painters per card id**: courts, Aces, Jokers and Void cards.
- **UIAUDIO's ownership.** UIAUDIO owns `src/ui/**` and `src/audio/**` *except* the frozen contract files Phase 2 names (`src/ui/store.ts`, the registries, the audio API). It also owns `src/content/uiaudio/**`.
- **Registry with fallbacks.** Content registers by id. A missing level becomes an **auto-generated graybox of the right size with N seals**. A missing enemy becomes a placeholder; a missing boss becomes a test boss. The full run is traversable from Phase 2 on, and every stream runs on its own.
- **Level format.** A `.ts` module per card (`content/clubs/levels/4C.ts`) holding:
  - an interior ASCII grid (terrain glyphs: solid, one-way, hazard, ladder/vine…; in free levels `S` start and `E` exit);
  - a legend that maps letters to entity ids, including rolled `mob` slots;
  - optional camera rooms.

  The builder adds the 2-tile bound (free: bedrock; card: the gilt frame and the corner-index nooks), rolls the mob slots from a seeded stream, and autotiles 47-blob tilesets. *(Amended 2026-12-04 by the user, `ORIGINAL_PROMPT.md` §9.)*
- **Transition.**
  1. The card face shows a **miniature of the whole level**, rendered once by Phaser into a texture. The discard pile reuses it.
  2. v1's screen-space portal: the dive ends with the face filling the view.
  3. A Bayer-dither dissolve hands over to the Phaser canvas, whose camera eases from "whole card" to 1× on the spawn as Nil drops in.
  - **Only one world simulates at a time.** During the dive and pull-out, the table runs. Phaser only renders on demand: one frame for the miniature or snapshot, then the first level frame for the dissolve. Both canvases are on screen only for the dissolve, about 0.3 s.
- **Debug:**
  - URL flags: `?card=7H`, `?seed=`, `?skipShuffle`, `?fresh`, `?boons=iris,yasuo`, `?weapon=maul`, `?hearts=`, `?gold=`, `?tier=`, `?void=bishop`, `?god` (invincible), `?hitboxes`, `?overview`, `?save=local`
  - Console API: `window.__SPADE__` (state, clearLevel, giveBoon, teleport…)

### Art pipeline (small: about 800 lines of tools in total)
1. **Sample-pack imports** (was "bedrock io"; amended by the user 2026-12-03). `tools/remap.ts` maps each imported sprite onto the target biome or character palette, then gives it an edit pass (silhouette and accessory changes). Nothing ships unaltered, and every import gets a provenance row in `docs/ART_SOURCES.md` (source → output → changes → license).
2. **Hand-authored sprites.** Palette-indexed text grids in TypeScript, compiled to PNG atlases by `npm run art:build`. `npm run art:sheet <id>` writes a ×4 review PNG.
3. **Generated where code does best:**
   - tilesets: a 47-blob painter fed with palette ramps;
   - parallax backdrops: silhouette generators for stalactite curtains, cloud banks, tree lines and ridges;
   - light pools, particles and glow halos.
4. **Animation budgets:**
   - Nil: idle 6, run 8, jump/fall 2+2, 4 attack sets × 3–4, hurt 1, dash 3, drop-in 6, death 8.
   - Enemies: idle 2–4, move 4–6, windup 2, attack 2–3, hurt 1, death 4.

---

## How sessions get context (the user's main ask)

| Doc | Size cap | Who reads it |
|---|---|---|
| `CLAUDE.md` | 8 KB | Every session, first |
| `PROGRESS.md` (Handoff block at the top) | Handoff ≤ 3 KB; older log rows move to `docs/progress-archive.md` | Every session, second |
| `DESIGN_BIBLE.md` | 60 KB, numbered §, with a "who reads which §" map | §0–§3 for everyone, plus mapped sections |
| `ARCHITECTURE.md` | 35 KB | §1–§4 for everyone, plus mapped sections |
| `docs/phases/PHASE_<n>.md` or `PHASE_3_<STREAM>.md` | 15 KB each | Its own session |
| `.claude/skills/*` | 6 KB each | On demand |

**Required reading per session stays at or under about 100 KB.** v1 required about 400 KB.

**Six hard rules** (they go in CLAUDE.md):
1. **The user's words outrank inference.** The locked decisions change only with the user's OK.
2. **Sim purity**, as described above: `src/sim/**` and `src/content/**` except `*.view.ts(x)`. An ESLint rule enforces it.
3. **One pixel grid:** 640×360, whole-number scaling only.
4. **Look at your screenshots.** Open every sprite sheet, level preview and snap you make, and judge it against the skill checklists.
5. **Phase 3 ownership:**
   - Each stream edits only its own `src/content/<stream>/`, `assets/<stream>/`, `tests/<stream>/` and `progress/P3-<STREAM>.md`. UIAUDIO also edits `src/ui/**` and `src/audio/**`, except the frozen contract files.
   - The framework is frozen. Requests for changes go in the stream's progress file, and Phase 4 applies them.
   - Streams reach other packs only by id.
6. **Progress protocol: the user's rule, verbatim from v1.**
   - Update PROGRESS after every task: checks pass, tick the box, rewrite the Handoff, commit locally (never push).
   - "Wrap up" means: start nothing new, finish or roll back cleanly, update the Handoff with the exact next task, commit.

**Numbers.** DESIGN_BIBLE.md sets the intent and the starting numbers. Once a number is in code (`src/sim/tuning.ts` or a content file, each citing its DESIGN §), **the code is the source of truth**. Tuning changes are logged in the PROGRESS decisions table; DESIGN_BIBLE.md is not edited for them.

**Git, branches and ports.**
- Phase 1 runs `git init -b main`.
- Phases 1, 2 and 4 commit on `main`. Phase 3 streams work in app worktrees on `p3/<stream>`.
  - **Amended by the user (Phase 1, 2026-12-03): "use branches".** Phases 1, 2 and 4 work on `p1/plan`, `p2/slice`, `p4/integrate` and merge into `main` with `--no-ff` at their gates (`ARCHITECTURE.md` §12).
- Ports: 5190 for main (5173 is the demo's, 5180 v1's), 5191–5198 for the streams (`.claude/launch.json`).
- **Phase 3 streams must start only after Phase 2 is committed and tagged `slice`.**

**Kickoffs** (`docs/KICKOFFS.md`):
- New session: *"You are SPADE v2 <Phase/stream>. Read CLAUDE.md and follow it."*
- Continuation part: *"Continue SPADE v2 <Phase/stream> from PROGRESS.md's Handoff."*

---

## Phase 1: planning and architecture (one Max session, maybe 2 parts)

**Output:** the spec, the scaffold and the schemas compile. No gameplay.

| Task | Work | Done-check |
|---|---|---|
| P1-T01 | `git init`; read MASTER_PLAN, ORIGINAL_PROMPT, SHUFFLE_SCENE, V1_LESSONS; skim v1 BIBLE §2, 5–19 and the demo; inventory `assets/source/bedrock` (license, contents, what maps to Nil, enemies, tiles, UI) → `docs/ART_SOURCES.md`; ask the user two one-line questions: the Yasuo name ("Fūjin"?) and the 4-card Void-hand reading | First commit; ART_SOURCES lists every bedrock file group, or "not yet supplied" |
| P1-T02 | Scaffold: `package.json` with exact pins, `npm install`, Vite/TS/ESLint (purity rule)/Vitest/Playwright configs, the folder tree, `src/schema/*.ts` (all data types), stub `main.ts` | `npm run typecheck`, `lint` and `test` green; the dev server boots a blank page on 5190 |
| P1-T03 | `DESIGN_BIBLE.md`: condense v1 BIBLE content into the locked decisions above. Sections: §0 locked decisions; §1 pillars and tone; §2 Nil and controls; §3 feel numbers; §4 run flow and deck; §5 card sizes and level rules; §6 rank setups; §7 combat and weapons; §8 boons; §9 shop and reels; §10 sanctum; §11 economy and difficulty; §12 biomes and palettes; §13 enemies; §14 courts; §15 Void and God; §16 audio; §17 UI; App. A requirements traceability (every user sentence → §) | ≤ 60 KB; every user requirement traced |
| P1-T04 | `ARCHITECTURE.md`: stack, folder ownership, module contracts (LevelScene ↔ sim, Game FSM, registry and fallbacks, UI store), level format and builder, the transition contract, art pipeline, debug flags, test strategy, ports and worktrees | ≤ 35 KB; schemas referenced by file, not duplicated |
| P1-T05 | 6 lean project skills, ported and simplified from v1 and rewritten for Phaser: `spade-pixel-art`, `platformer-feel`, `card-table-physics`, `card-level-authoring`, `boss-design`, `spade-playtest`; plus `.claude/launch.json` (no game-specific skills exist in the plugin catalog, which was checked) | Each ≤ 6 KB, with a checklist |
| P1-T06 | `docs/phases/PHASE_2.md` (task list below, refined with done-checks) | ≤ 15 KB |
| P1-T07 | 8 `docs/phases/PHASE_3_<STREAM>.md` (a shared §"rules" block, word for word) | Each ≤ 15 KB |
| P1-T08 | `docs/phases/PHASE_4.md` | ≤ 15 KB |
| P1-T09 | Final `CLAUDE.md`, `PROGRESS.md` and `KICKOFFS.md`; a palette sheet PNG (`tools/palette-sheet.ts` → `docs/art/palettes.png`) for the user to review | Under the size caps |
| P1-T10 | **Cold read:** a fresh subagent plays "Phase 2 session" and another plays "the HEARTS stream", reading only what CLAUDE.md tells them. They list ambiguities, and the session fixes them. Then ask the user for sign-off on the summary and the palette sheet | All findings fixed; Handoff → P2-T01 |

## Phase 2: core vertical slice (one Max session, likely 2–3 parts)

**Rule: a playable level by the end of part 1.**

| Task | Work |
|---|---|
| P2-T01 | App shell: canvas stack (three + Phaser), integer scaler, Preact root, loop, input, debug flags |
| P2-T02 | Sim core: rng, deck (riffle, wash, holo roll, Norns, Loki), RunState, Profile and SaveStore (memory, plus local behind the flag), tiers, tuning, with unit tests (port the demo's deck and rng tests) |
| P2-T03 | Platformer sim: port the demo's controller, collide and tilemap; level builder (frame, indices, autotile) |
| P2-T04 | Phaser LevelScene: tiles, camera, parallax, light layer; Nil drops in; graybox test card |
| P2-T05 | **Nil**: art and animation; move, jump, coyote, buffer, double jump, dash, pogo; hurt, i-frames, hearts, death |
| P2-T06 | Combat: the Edge 3-hit chain, up and down attacks, hit-stop, shake, knockback, damage pipeline |
| P2-T07 | Enemy framework and **one enemy, the Lantern Monk** (♣ Ranged) |
| P2-T08 | Objective kit: seals, exit index, arena lock and waves, Pip-Bearer, nest, rising threat (placeholder visuals) |
| P2-T09 | All 13 boons wired, plus Q Valkyrie, E Zeus (cursor) and R Ra with VFX |
| P2-T10 | Clubs biome kit v1 and **the slice level 4♣ "The Ambush"** (23×32) in real art |
| P2-T11 | **Table port:** the demo's TableScene, props, cards and physics, plus v1's pixel post (`frame.ts`, `pixelRenderer.ts`, `tablePost.ts`); pixel card faces and holo shimmer; the RULES card; the Dealer silhouette; Altar and Wardrobe removed |
| P2-T12 | Flow: dive and pull-out with the level miniature, discard, auto-next; death and summary; Void-hand stub; graybox fallback for every card; test boss |
| P2-T13 | HUD v1 and UI kit (hearts, gold, QER, badge, boss bar, panels, pause) |
| P2-T14 | Audio: sfx synth port, sequencer, a sketch of the ♣ theme |
| P2-T15 | Tools: `levels:check` (parse, size, frame, N seals, ids, base-kit reachability BFS), `levels:preview`, `art:build`/`art:sheet`, `remap`, `snap`; e2e smoke (boot → shuffle → draw → dive → clear → return) |
| P2-T16 | Phase 3 handoff: freeze the framework, create stream folders and `progress/P3-*.md` from a template, tag `slice` |
| P2-T17 | **The user's playtest gate:** feel (movement, combat, pogo, dash), look (Nil, 4♣, the pixel table), the flow, 60 fps. Each fix becomes P2-T18 and on |

## Phase 3: 8 parallel streams (Max or extra-high; each in its own worktree on `p3/<stream>`)

| Stream | Owns and delivers |
|---|---|
| **CLUBS** | ♣ biome kit (tiles, backdrops, props, lights, traversal mechanics); 7 enemies (polishing the Monk); levels 2♣–10♣ (polishing 4♣); Rising Dark and nest visuals; Ace sanctum skin |
| **SPADES** | Same for ♠ (Collapsing Cloudbank) |
| **DIAMONDS** | Same for ♦ (Wildfire) |
| **HEARTS** | Same for ♥ (Rockslide) |
| **COURT** | Jack, Queen and King brains; 3 arena layouts (free-form, court bucket: amended 2026-12-04 by the user, `ORIGINAL_PROMPT.md` §9); 12 suit variants (art plus signature); card-face portraits |
| **VOID** | Void hand table sequence, Void biome kit, Bishop, Cultist, Horror, God of Spades (3 phases), victory flow |
| **BAZAAR** | Joker shop level, Motley, 5 wares, boon altar, Fool's Fortune, Prism Reel, the 3 other weapons (Maul, Darts, Rapier), all 18 icons, Ace sanctum layout, fountain (both sips), chest, Joker and Ace card faces |
| **UIAUDIO** | HUD final, menus and settings, run summary, tooltips; every music theme; the SFX library; mixing and ducking |

- **Gate per stream:** its levels pass `levels:check`, every snap has been reviewed, and its progress file has a final Handoff.
- **Cross-stream needs** (a court using suit minions, a shop using UI) go through ids and fallbacks. Wiring waits for Phase 4.

## Phase 4: integration and polish (one Max session, likely 2–3 parts)

| Task | Work |
|---|---|
| P4-T01 | Pre-merge audit |
| P4-T02 | Merge in order: UIAUDIO → BAZAAR → CLUBS → SPADES → DIAMONDS → HEARTS → COURT → VOID (gate after each) |
| P4-T03 | Apply framework requests; cross-wiring (court minions, music cues, icons, holo) |
| P4-T04 | Balance: `sim:economy`, tier difficulty, weapon damage-per-second parity, healing budget |
| P4-T05 | Feel pass |
| P4-T06 | **Full-run e2e** from the RULES card through the Void hand and the God (debug-accelerated), plus a manual playthrough of a sample of each card type |
| P4-T07 | Performance (60 fps at 1080p and 1440p) |
| P4-T08 | Settings and accessibility (reduced motion, shake toggle) |
| P4-T09 | Tauri exe |
| P4-T10 | Docs close-out |
| P4-T11 | **The user's final playtest**; fixes become P4-T12 and on |

---

## V1_LESSONS.md (anti-goals, in short)
1. Spec bloat kills context. Respect the caps.
2. Don't build engines. Phaser, a palette remap and grid sprites are enough.
3. Reach a playable level early. Port, don't rewrite: the controller, the table, the pixel post.
4. Few rules. No paperwork processes.
5. Build only what the user asked for, plus what makes it feel good.
6. Keep what worked: the demo's feel constants, the Rapier rules (frozen squared stack, light palm, the RNG owns order), the pixel-table post, and v1's design content.

## Verification

- **Phase 0 (this session).**
  - Every file in the handoff table exists under `Spade_v2`.
  - `ORIGINAL_PROMPT.md` contains the user's text verbatim.
  - `boons.csv` is byte-identical to v1's.
  - A fresh Explore subagent, told only "read CLAUDE.md and say what you'd do first", names P1-T01 correctly and finds no contradictions with this plan.
- **Phase 1.** `npm run typecheck`, `lint` and `test` are green on the scaffold. The doc size caps hold. The cold-read findings are resolved. The user signs off.
- **Phase 2.**
  - Unit tests: deck, boons, economy, tiers, level parse and validate.
  - `levels:check 4C` is green.
  - The e2e smoke passes.
  - Snaps are reviewed: the table, 4♣ and Nil's sheet.
  - The user's playtest gate is passed.
- **Phase 3.** Each stream's gate, as above.
- **Phase 4.**
  - The full-run e2e passes: RULES, then 54 cards, the Void hand, the God, victory.
  - A manual run reaches at least one court, one shop, one sanctum (both sips heard) and one holo reel.
  - 60 fps.
  - The Tauri build launches.
