# SPADE v2: Design Bible

The game's design in one place: intent plus **starting values**. Written in Phase 1 (2026-12-03) from `docs/MASTER_PLAN.md` (authoritative for the locked decisions) and v1's bible, condensed.

**Numbers rule.** Every number here is a starting value. Once a number is in code (`src/sim/tuning.ts` or a content file, each citing its §), **the code is the source of truth**. Tuning changes are logged in `PROGRESS.md` decisions; this file is not re-edited for them.

**Units.** Tiles are 16 px. Time is in ticks at 120 Hz (54 ticks = 0.45 s). Speeds in tiles/s. Damage to Nil in whole hearts; damage to enemies in HP.

## Who reads which §

| Reader | Sections |
|---|---|
| Phase 2 | All |
| Every Phase 3 stream | §0–§3, plus its own below |
| CLUBS, SPADES, DIAMONDS, HEARTS | §5, §6, §11, §12 (own suit + shared), §13 (rules, own suit, §13.6), §16.3; `docs/BIOME_KIT.md` |
| COURT | §7.1, §12.6, §13.1, §14, §16, §17.2 |
| VOID | §4.6, §7.1, §12.6, §14.2, §15, §16 |
| BAZAAR | §4.5, §7, §8, §9, §10, §11, §12.6 |
| UIAUDIO | §4.2–§4.4, §8.1, §9.4, §16, §17 |
| Phase 4 | All |

---

## 0. Locked decisions (summary; the master plan holds the full text)

- **Stack:** TS + Vite; three.js + Rapier table (the demo's); Phaser 3.90 as the level view; a pure-TS 120 Hz sim; Preact UI; Web Audio; Tauri in Phase 4.
- **Look:** 16-bit discipline, 32-bit-era presentation, **one 640×360 grid**, whole-number scaling, ink letterbox `#0d0a10`.
- **Cards:** number cards are levels (break N seals, N = rank; §5–§6), the suit is the biome; faces are minibosses (§14); Aces sanctums (§10); Jokers shops (§9). 54 cards + RULES on a fresh profile. HP ×1.0/×1.5/×2.0 every 18 cards.
- **Sizes:** 2 smallest, 11 (J/Q/K) the full card (§5).
- **Void:** a **4-card hand**: Bishop, Cultist, Horror (hidden order), then the God (user-confirmed).
- **Weapons:** the Edge ♠ (start), Lantern Maul ♣, Glasswing Darts ♦, Ardent Rapier ♥; a holo card always swaps to another (§7).
- **Boons:** the CSV's 13; Yasuo renamed **Fūjin** (user); prices average 200 (§8). **Save:** in memory; local behind `?save=local`.
- **Cut** (master plan §16): Umbra, Starglass, Wardrobe, Altar, Dealer dialogue, Resonance/Overflow, 40 barks, Lesser/Ascended forms, Lurkers, Summoners, art DSL and lints, the 18-layer renderer, the Scythe weapon.

---

## 1. Pillars and tone

### 1.1 Pillars (in priority order)

| Pillar | In practice |
|---|---|
| **1. Fun first: simple, pretty, smooth** (the user, Phase 1) | See §1.2. When two designs compete, pick the simpler one that feels better in the hands |
| **2. Hollow Knight mood, a shade darker** | Dark readable silhouettes with a few bright features; deep parallax; fog; quiet melancholy; pogo combat; dense, carved, "full" levels |
| **3. A splash of Hades** | The table as hub, god boons, a jester shopkeeper, the fountain room, title cards, a run summary, punchy combat audio |
| **4. The card is the level** | Every level is card-shaped, gilt-framed, carries its corner indices and pip seals, and reads as its card |
| **5. Physical deck, honest odds** | Real shuffle physics, but the seeded RNG owns the order; gambles are fair and shown |

### 1.2 Fun-first rules (every stream checks its work against these)

1. **Forgiving inputs.** Coyote time, jump buffer, corner correction, attack buffering during recovery, generous pogo boxes. Nil's hurtbox (11×21) is smaller than the sprite.
2. **One new idea at a time.** Each rank introduces at most one enemy role (§6); a level teaches its biome mechanic safely before it adds stakes.
3. **Read it in a glance.** Every enemy has a rim light or an emissive accent; every attack shows a `#fff4c8` glint and lasts ≥ 0.45 s of windup; hazards glow at their tips; gameplay is always the nearest, highest-contrast plane.
4. **Short and punchy.** Rank 2 plays in 20–40 s, rank 10 in about 2 minutes. No backtracking chores: seals sit near the route, and when 2 or fewer remain a small HUD arrow points to the nearest.
5. **Mistakes cost a little, not a lot.** Hazards cost 1 heart and respawn Nil at the last safe ground; death goes back to the table in a few seconds.
6. **Juice every action.** Hit-stop, shake, sparks, a sound for every input; a big moment when the last seal breaks and the exit opens.
7. **Visual simplicity.** Limited biome palettes, strong silhouettes, flat-shaded bodies (no dithering on actors), fogged backgrounds. Clean beats busy.
8. **No busywork systems.** Nothing on the cut list returns without the user's OK.

### 1.3 The 16-bit discipline

- 16 px tiles; 1-bit sprite alpha (blending only for lights, glow, fog, particles, haze).
- Selective 1-px outlines in the sprite's own darkest colour, never pure black on lit sprites.
- Enemies ≤ 12 colours; Nil, Elites and bosses ≤ 16 (outline included). Smallest feature 2 px (glinting eyes may be 1).
- Dithering only on backgrounds, light pools and the table post. No runtime rotation or scaling of sprites (integer flips only; VFX excepted).
- Presentation: 3–4 parallax layers, foreground silhouettes at ≈ 1.3× scroll, fog, a darkness layer with dithered light pools (MULTIPLY), additive glows, ambient particles.

**Original IP.** Hollow Knight and Hades are tonal references only: never copy their characters, names, layouts, sprites or music. **Art comes from the user's sample packs** (influence and use, `docs/ART_SOURCES.md`): remapped and edited, or redrawn at our sizes.

---

## 2. Nil and controls

### 2.1 Nil, the Blank
A misprinted card with no suit and no rank, crawling back into the Dealer's deck to beat the house. An anti-hero: mysterious, quiet, not here to save anyone.

- **Look:** tall, lean, hooded (reads at 1× as a hooded figure with a scarf and a blade); a cracked porcelain half-mask with a spade-shaped eye slit and one ember eye; a charcoal cloak with a gilt card-edge lining; a long ash-crimson scarf trailing in motion.
- **Size:** frame 32×40 px, hitbox 11×21 px, hood tip ≤ 30 px above the feet (fits 2-tile corridors). A warm self-light around the mask (radius 4 tiles). **Hearts** 10, cap 14.

**Palette (16):** `NIL` in `src/content/palettes.ts`: an ink outline, a charcoal cloak, gilt lining, ash-crimson scarf, porcelain mask, ember eye, black blade with a cool edge. The cloak is dark on purpose; Nil reads through the mask, lining, scarf and a 1-px rim light.

**Animations:** idle 6 (140 ms), run 8 (one cycle per 2 tiles), jump rise 2, apex 2, fall 3, land 2 (dust puff), double jump 4 (gilt card-flash), dash 3 (+3 ink afterimages), attack side ×3 sets / up / down: 3–4 frames each locked to sim ticks, per weapon; hurt 1 + white flash; death 8 (shatters into card shards); drop-in 6 (falls from card dust); interact 3; drink 4; cast Q/E/R 3/2/3.

### 2.2 Controls

| Action | Keys |
|---|---|
| Move | A/D or ←/→ |
| Aim (attack direction) | W/S or ↑/↓ |
| Jump | Space; tap again in the air to double jump (Iris) |
| Drop through a one-way platform | S + Space |
| Attack | J or left mouse |
| Dash (Fūjin) | Shift, K or right mouse |
| Valkyrie / Zeus (aims at the cursor) / Ra | Q / E / R |
| Interact (shop, fountain, chest) | F |
| Drink Invincibility potion | 1 |
| Pause / run status | Esc / Tab |
| Speed up table and transitions | Hold Space (outside levels): ×3 |

- **Directional attacks:** attack = side; W + attack = up; airborne S + attack = down (the pogo); grounded S + attack = side.
- Q/E/R slots read "unclaimed" until the boon is owned; pressing them does nothing.

---

## 3. Feel

### 3.1 Movement (the demo's `FEEL` constants, ported unchanged)

| Constant | Value |
|---|---|
| Run speed | 9 tiles/s; accel ground 90 / air 60 tiles/s²; decel ground 110 / air 60 |
| Jump | Apex 4.2 tiles in 0.36 s at full hold (gravity ≈ 64.8 tiles/s², v₀ ≈ 23.3 tiles/s) |
| Fall | Gravity ×1.6 when falling; max fall 26 tiles/s |
| Jump cut | vy × 0.45 on release while rising (once per jump) |
| Apex hang | Gravity × 0.5 while \|vy\| < 2 tiles/s and jump held |
| Coyote / buffer | 12 ticks (0.10 s) / 14 ticks (0.12 s) |
| Corner correction | 0.3 tiles, upward moves, prefers the input direction |
| Drop-through | 10 ticks of one-way pass-through |
| Bounce pad `*` | vy = 30 tiles/s up |
| Updraft `&` | +150 tiles/s² up, capped at 14 tiles/s up |
| Pogo | vy = 18 tiles/s up; resets dash and double jump |
| Landing event | After > 6 ticks airborne (land anim, dust) |

**Authoring envelope** (the validator is authoritative): full jump ≈ 4.2 tiles high; step-up 4 tiles (5 is not reachable); flat gap at full speed ≈ 6 tiles; pogo rise ≈ 2.5 tiles; Iris adds ≈ 3.6 tiles; Fūjin dash 6.5 tiles.

### 3.2 Camera

| Rule | Value |
|---|---|
| View | 40×22.5 tiles (640×360) |
| Follow | Critically damped: 0.12 s horizontal, 0.18 s vertical |
| Look-ahead | 2.5 tiles in the facing direction, eased over 0.5 s |
| Dead zone | ±1.5 tiles vertical; grounded target 2 tiles above the feet |
| Look up/down | Hold W/S standing still 0.4 s: pan 4 tiles |
| Rooms | Optional camera rooms clamp the view; changes ease over 0.35 s |
| Card edge | May show up to 3 tiles past the frame, so the gilt and a sliver of felt read |
| Small cards | A level smaller than the view is centred, floating on the felt |
| Shake | Trauma 0–1; offset 4 px × trauma²; decays 1.6/s; scaled by the Shake setting |

### 3.3 Hearts, damage, hazards

| Rule | Value |
|---|---|
| Damage to Nil | 1 heart normally; **heavy** attacks (Brute charges, boss heavies) 2 |
| I-frames after a hit | 120 ticks (1.0 s), blinking |
| Knockback on Nil | 8 tiles/s away, 10 up, 14 ticks without control |
| Hazards | Spikes, liquid, pursuit fronts: 1 heart, then a 0.35 s fade and respawn at the **last safe ground** (solid, not crumbling, ≥ 1 tile from a hazard) |
| Liquid | Hurts once the feet are > 0.35 tiles under the surface |
| Death | Hearts reach 0; a held Death Defiance revives instead (§9.2) |
| Interact radius | 1.5 tiles; the nearest target in front wins |

**Feedback** (presentation only):

| Event | Hit-stop | Trauma | Flash |
|---|---|---|---|
| Nil lands a hit | 6 ticks | 0.12 | Target white 10 ticks |
| Nil kills | 10 | 0.25 | Target white 10 ticks |
| Stagger (Maul) | 18 | 0.2 | — |
| Nil is hurt | 10 | 0.45 (heavy 0.6) | Nil white 10 ticks; 1-px chromatic split 0.15 s |
| Boss phase roar | — | 0.5 | Boss white 10 ticks |

**Healing is scarce:** fountains (§10), Heart Tonic and Vessel (§9), court and Void clears (§11, §15), the Rapier's Ardor (§7.2), Death Defiance.

### 3.4 The base-kit rule
**Every level is beatable with the base kit:** the Edge, no dash, no double jump, no abilities. Boons only make it easier; secrets may need them. `levels:check` proves it. On pogo surfaces (spikes, bells, seals, bulbs) every weapon's down attack bounces at least the base pogo.

---

## 4. Run flow and deck

### 4.1 The run

```
BOOT → TABLE (Riffle R / Wash W / Gather G) → Draw D (first card always dragged and flipped by hand)
→ [fresh profile: the RULES card floats onto the deck first → tutorial] → reveal → (holo? → Prism Reel)
→ dive → level → clear tally → pull-out → discard toss → next card auto-flips … → deck empty
→ VOID HAND (3 bosses, hidden order) → God of Spades → "THE DEALER FALLS"
Death (no Death Defiance) → "THE HOUSE WINS" summary → back to the table, new shuffle.
```
- A run starts at the first draw; before that, shuffling is free. Pause (Esc) works in levels; "Abandon run" counts as a death.
- The flow FSM and its states: `ARCHITECTURE.md` §4.1.

### 4.2 The table (the demo's scene; the user loves it: keep its feel)
Look, layout, camera, riffle, wash, gather, flip, toss and every flow timing (flip 0.7/0.62 s, banner, dive 1.05 s, tally 1.7 s, pull-out 0.95 s, next card 0.35 s, death → summary 1.6 s) are **the demo's, ported with their numbers**: `docs/reference/SHUFFLE_SCENE.md` §2–§3 and `DEMO_FACTS.md` (Transition, Timings). It renders on the 640×360 grid through v1's pixel post (Bayer dither, soft quantize toward `TABLE`). v2 changes only:
- **No Altar or Wardrobe**; the deck, discard pile, candles, window and Dealer stay. The Dealer has **no dialogue**: his dim eyes brighten 1 s at a run's first draw and at its end.
- Faces and backs are **126×176 px pixel art** (pixel indices and pips, holo shimmer, RULES text in Pixelify Sans).
- The dive ends in a ≈ 0.3 s Bayer dissolve into the level; the discard lands face-up showing the level's miniature. Landscape cards turn 90° in their flip so the camera never rolls.

### 4.3 Table prompts (lower-third caption with the ink brush-sweep)

| State | Caption | Sub-caption | Buttons |
|---|---|---|---|
| Idle | *Shuffle the deck.* | Drag the deck sideways to riffle it, or wash it across the felt. | RIFFLE R, WASH W |
| Washing | — | Sweep the cards with the mouse. | GATHER G |
| Squared | *The deck is ready.* | Shuffle again, or draw your first card. | RIFFLE R, WASH W, DRAW D |
| Await first draw | *Draw the top card.* | Drag it off the deck and let go to turn it over. | — |

### 4.4 The RULES card
- Fresh profile only (`profile.seenRules` false). It floats onto the deck top when the draw begins, so no shuffle touches it, and it is the card flipped by hand. Its face opens 1:1 as a readable rules page ("SPACE or click to begin").
- **Tutorial level** (portrait 27×37, UIAUDIO builds it): calm, illuminated-manuscript look. Stone tablets (text shows when Nil is near) teach move, jump, attack, pogo, interact; a training dummy; **2 seals** teach the objective; then the exit.
- No death: hearts can't drop below 1; hazards respawn without damage. It never counts toward n, tiers or rewards. Clearing it sets `seenRules`; the next card auto-flips.

### 4.5 Deck rules

| Rule | Value |
|---|---|
| Order | Seeded Fisher–Yates at build; riffle = Gilbert–Shannon–Reeds (cut ~ Binomial(n, ½)); wash = Fisher–Yates of the draw pile; each shuffle re-mixes the stream. Physics only shows the result. Ids: `src/schema/cards.ts` |
| Tier | n = cards drawn this run, 1-based (Aces and Jokers count; RULES and Void don't). `tier = floor((n−1)/18)` → HP ×1.0 / ×1.5 / ×2.0 for enemies and courts, rounded at spawn; the HUD shows 1–3 |
| Norns | On buy: the 3 lowest remaining (2 < … < 10 < J < Q < K; no Aces or Jokers; seeded ties) move to the top, ascending |
| Loki | On buy: a random remaining non-Ace, non-Joker card becomes Loki's Joker (`JKL1`…) in place; the deck stays 54 |
| Holo | Each 2–10 rolls 20% at build (≈ 7 per run); identical backs; on reveal a 0.5 s prismatic sweep and chime, then the **Prism Reel** (§7.3) |
| Shop rolls | Skip owned boons, Ra once owned, Norns/Loki when no card qualifies |

### 4.6 The Void hand (table side)
After the 54th discard the table, candles and room dissolve into a violet starfield (1.5 s pixel dissolve). The Dealer rises, eyes lit, and fans **4 face-down black-and-gold cards** (1.2 s): the three Void bosses in a hidden seeded order, then the God. Each reveal flips the card to its portrait face, then the dive. Hearts carry over; **each Void boss win heals 3 hearts**. VOID registers this sequence through the table-sequence hook (`ARCHITECTURE.md` §4.5).

---

## 5. Card sizes and level rules

### 5.1 Sizes ("2 smallest, 11 = the full card")
`k = 3 + 7·(r−2)/9`, `w = round(5k)`, `h = round(7k)` in tiles, portrait, frame included (code: `src/sim/level/size.ts`).

| Card | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| Size | 15×21 | 19×26 | 23×32 | 27×37 | 31×43 | 34×48 | 38×54 | 42×59 | 46×65 |
| Interior | 11×17 | 15×22 | 19×28 | 23×33 | 27×39 | 30×44 | 34×50 | 38×55 | 42×61 |

Number cards are portrait. **J, Q, K, Void and God:** the full card 50×70 dealt sideways, so **landscape 70×50** (interior 66×46). **Ace sanctum** portrait 31×43; **Joker shop** landscape 54×38; **RULES** portrait 27×37. The interior is the size minus the 2-tile frame on each side.

Rank 2 fits on one screen; a full card is ≈ 1.25 × 3 screens.

### 5.2 The card shape (generated; authors write only the interior)
- **Frame:** 2 tiles of gilt ornament; its rounded corners are drawn inside the frame band.
- **Corner indices:** the rank and suit as carved monuments. **Top-left index = Nil's drop-in nook. Bottom-right index = the exit portal** (rotated 180°, like a real card). Each nook is 3×4 interior tiles the builder stamps clear; authors leave them `.`.
- Shared layouts: Aces, Jokers and each court face use one layout across suits, reskinned per suit: 36 unique number levels + 3 courts, 1 sanctum, 1 shop, 1 tutorial, 3 Void, 1 God.

### 5.3 "Full, not floaty" (the user: "levels appear full … very similar to hollow knight")
Authoring rules, checked by eye on the preview (no lints):
1. **Carve, don't scatter.** Start from solid mass; carve rooms, shafts and tunnels. Walls and floors ≥ 2 tiles thick (one-ways, crumbles, gates and supported platforms excepted).
2. **Every platform is supported** by a chain, pillar, ruin or branch, or grows from a wall.
3. **A backwall behind every air tile** (automatic), except `:` sky windows, used sparingly.
4. **At least one prop cluster per room**, edge decor on exposed edges (automatic, from the biome).
5. **One secret per level** (a breakable `%` wall hiding an urn or a shortcut).
6. **Beatable with no boons** (§3.4).
7. **Distinct:** each level is its own place with a landmark (a chapel, a bell gallery, a fallen keep, a rope gorge).

### 5.4 Pip seals
- Every number card holds exactly **N seals** (`P`), N = rank. A seal is a gold suit sigil in a crystal cage on a small plinth: **one hit breaks it** (1 gold, a chime; it is also a pogo surface). When the last one breaks: a choir swell, the exit index lights up, the camera nudges toward it, and the HUD reads "The way is open".
- **Seals sit near the printed pip spots,** each within `max(3, 0.2 × interior width)` tiles of a distinct spot (matched one-to-one). Spots are normalized over the interior (x: L .25, C .5, R .75; y from the top):

| Rank | Portrait spots |
|---|---|
| 2 | C .15, C .85 |
| 3 | C .15, C .5, C .85 |
| 4 | L/R .15, L/R .85 |
| 5 | rank 4 + C .5 |
| 6 | L/R at .15, .5, .85 |
| 7 | rank 6 + C .325 |
| 8 | rank 6 + C .325, C .675 |
| 9 | L/R at .15, .383, .617, .85 + C .5 |
| 10 | L/R at .15, .383, .617, .85 + C .267, C .733 |

- Seals sit on or just off the route. The bottom-right exit stays sealed until all break; touching it then clears the level.

---

## 6. Rank setups (number = setup, suit = biome and enemies)

### 6.1 The nine setups

| Rank | Setup | What it is | Introduces | Target time |
|---|---|---|---|---|
| 2 | **Pilgrim's Path** | A gentle route that shows the biome's traversal mechanic safely, then once with mild stakes | Crawler | 20–40 s |
| 3 | **The Ascent** | Drop down the left, climb a central tower past the seals, slide down a right-hand chute to the exit | Flitter | 30–50 s |
| 4 | **The Ambush** | One seal locks an arena (gates `!` slam) for **2 waves** | Ranged | 40–60 s |
| 5 | **Trapwork** | A hazard gauntlet from the biome's traps | Sentinel | 45–70 s |
| 6 | **The Hunt** | **3 of the 6 seals are carried by fleeing Pip-Bearers**; kill a bearer and its seal drops | Warden | 50–80 s |
| 7 | **The Pursuit** | Breaking the first seal wakes the suit's threat (§6.3); outrun it to the rest | — | 50–80 s |
| 8 | **The Siege** | Brutes and Wardens guard clusters of seals in fortified rooms | Brute | 60–90 s |
| 9 | **The Nest** | **Every seal is a nest** that hatches the suit's Crawler until broken | — | 70–100 s |
| 10 | **The Crucible** | **3 arena locks**, the last against the suit's Elite; the other seals lie between | Elite | 90–120 s |

- A level uses only roles introduced at its rank or below. Hazard density: ranks 2–4 at most 1 hazard cluster per room and never a precise jump; 5–7 one or two; 8–10 two or three, combined allowed.
- **Threat budget** `4 + 3·(r−2)` (4, 7, 10 … 28): the placed enemies' role costs (§13.1) sum to within ±15%. Arena waves count; nest hatchlings, splits and summons don't.

### 6.2 The objective kit (framework code, built once in Phase 2)

Seals and exit (§5.4), pursuit (§6.3), plus:

| Piece | Rule |
|---|---|
| Arena lock | Entering its rect, or breaking its seal, closes the gates; waves spawn in turn (each when the previous is dead), each spawn point glowing 0.6 s first; the gates open after the last |
| Pip-Bearer | A non-Elite enemy tagged `bearer` with a glowing seal on its back; flees Nil within 9 tiles, cowers at walls, calms out of sight. Its seal drops where it dies |
| Nest | A pulsing seal-pod. While Nil is within 10 tiles and < 2 of its hatchlings live, it hatches the suit's Crawler (no gold or threat, half HP) every 4 s after a 0.6 s wobble. 3 hits break it |

### 6.3 The rank-7 threats

| Suit | Threat | From | Look |
|---|---|---|---|
| ♣ | Rising Dark | below | A flood of ink-black water with cyan eyes |
| ♠ | Collapsing Cloudbank | above | The cloud ceiling falling in, ink-black reapers' hands in it |
| ♦ | Wildfire | below | A wall of crimson flame through the trees |
| ♥ | Rockslide | above | An avalanche of rock and snow |

It starts 8 tiles behind Nil after a 2 s grace, moves 0.9 tiles/s, and **never covers an unbroken seal** (it stops 4 tiles short). Touching it: 1 heart, respawn at the last safe ground ≥ 4 tiles ahead (if none, it recedes 6 tiles). **When the last seal breaks it recedes over 2 s.** Routes never dead-end.

---

## 7. Combat and weapons

### 7.1 Damage pipeline (Nil → enemy)
1. **Base:** the swing's damage (abilities: their own base, §8.2).
2. **Bonus bucket:** × (1 + sum of bonuses): Fenrir +20%, Heracles up to +50%, Strength Draughts +10% each.
3. **Crit (Beowulf, 10%):** kills any non-boss outright; ×2 on bosses.
4. **Percent effects (Ra)** against the target's tier-scaled max HP.
5. **Defense:** frontal shields block a hit fully (clang, recoil) unless the weapon breaks shields; immunity (the Matriarch's Wards) blocks everything.

Round to a whole number, minimum 1 unless blocked. At most one hit per target per swing. Knockback dealt: S enemies 7 tiles/s and 10 ticks of stagger, M half, L and XL none. A side hit pushes Nil back 4 tiles/s for 3 ticks.

### 7.2 The four weapons (Phase 4 balances sustained DPS to within ±15%)

| Weapon | Chain and timing | Boxes and reach | Special |
|---|---|---|---|
| **♠ The Edge** (start; a notched black blade) | 3 hits (high, low, wide), 10 each; 34-tick cycle: active ticks 0–6 (instant), 27 recovery; resets after 0.35 s idle | Side 1.6×1.0 tiles; hit 3 1.9×1.1, ×1.5 knockback; up 1.0×1.6; down 1.2×1.4 (air) | Pogo 18 tiles/s |
| **♣ Lantern Maul** (slow, heavy) | 2 hits, 26 each; 66-tick cycle | 1.4×1.4 | Staggers non-bosses 0.4 s; breaks shields from the front. **Hold 0.5 s:** a 40-damage slam + ground shockwave 3 tiles each way at 18 tiles/s (18 dmg); in the air a 30 tiles/s plunge into the shockwave. Pogo 16 |
| **♦ Glasswing Darts** (ranged fan) | 3 darts at −8°, 0°, +8°, 6 each; 28 tiles/s, range 9; 38-tick cycle | Flick 1.0×1.0 for 9 when an enemy is within 1.2 tiles in front | A dart hitting within 3 tiles below bounces Nil at 12 tiles/s |
| **♥ Ardent Rapier** (fast thrusts) | 4 hits, 7 each; 24-tick cycle | Thrust 1.8×0.5 | Hit 4 lunges 2.5 tiles over 0.12 s for 14, through S enemies. **Ardor:** every 40 hits heals 1 heart, max 2 per level (counter carries over) |

Every weapon has up and down attacks and pogoes (on pogo surfaces at least the base 18); the next press buffers during recovery; abilities never use the weapon.

### 7.3 Prism Reel (holo cards)
- Plays at the table after the holo sweep, before the dive: the card lifts, a floating prism forms above it, and inside it a **single reel** of the four suit sigils spins: fast 1.0 s, slowing 1.1 s, settle 0.3 s (≈ 2.4 s), with whispers, chimes and prismatic motes. Holding Space plays it ×2.
- It **always lands on one of the other three weapons** (seeded, 1/3 each). The old weapon **shatters into card shards** (0.6 s); the new one forms in Nil's hand as the dive begins.

---

## 8. Boons

### 8.1 Rules
- The 13 from `data/boons.csv` (`card` = the boon's rank). Permanent for the run, owned once, sold only in Joker shops. Prices average **200**; the Fool's Fortune price is computed from the data.
- Each has a unique **24×32 card-style icon**: a gilt frame, the CSV rank in the corner, a god emblem in the centre.

### 8.2 The thirteen

| Rank | Id | Price | Exact rule |
|---|---|---|---|
| 2 | `hermes` | 100 | +20% run speed, +15% acceleration |
| 3 | `iris` | 140 | One double jump per airtime at 85% height; refreshed on landing and pogo |
| 4 | `fujin` | 160 | Dash (Shift): 19 ticks, 6.5 tiles, gravity off, no i-frames; one per airtime (refreshed on landing or pogo); 0.5 s cooldown |
| 5 | `fafnir` | 120 | Level-clear gold × 1.4, then +5 |
| 6 | `beowulf` | 220 | 10% per hit to crit (§7.1); a gold "CRIT" spark |
| 7 | `fenrir` | 240 | Swing cycles ÷ 1.25 (min 8 ticks), +20% damage |
| 8 | `loki` | 150 | On buy: Loki's Joker replaces a card (§4.5) |
| 9 | `norns` | 130 | On buy: Cheat the Cards (§4.5); toast "Fate woven" lists the 3 |
| 10 | `achilles` | 180 | Below 20% of max hearts: 3 s invulnerable (gold shimmer); once per level |
| J | `heracles` | 230 | +1% damage per second in a level, cap +50%; resets per level; paused in title cards |
| Q | `valkyrie` | 300 | **Q**, 20 s: a sword falls 3 tiles ahead, 5 strikes of 15 in a 4×3-tile area |
| K | `zeus` | 280 | **E**, 5 s: a homing bolt (30 tiles/s, 720°/s), 2 hits of 12, through walls, at the enemy nearest the cursor within 20 tiles (none: 12 tiles toward the cursor) |
| A | `ra` | 350 | **R**, once per run: every living non-boss dies; courts lose 35% max HP, Void and God 20%. With nothing alive it is not spent |

Names are "Boon of Hermes", "Boon of Fūjin", "Boon of the Norns", "Boon of the Valkyrie" and so on. Emblems: winged sandal, rainbow arc, wind bag, dragon on a coin, cleaving claw, wolf head, serpent mask, three threads, armoured heel, lion pelt, winged sword, thunderbolt, sun disk.

**Ability timings:** Valkyrie: cast 0.15 s (Nil keeps moving), the first strike lands at 0.4 s, the rest 0.12 s apart. Zeus: cast 0.1 s, hits 0.1 s apart. Ra: a 0.6 s windup (sun disk raised, gold wash; dimmed under reduced motion), then the blast; enemies not yet spawned are untouched.

**Edge rules:** Achilles counts against current max (10 max → triggers at 1 heart). Beowulf crits never kill bosses outright. Excommunicate (the Void Bishop) seals Valkyrie or Zeus if owned, else the Fūjin dash, for 8 s.

---

## 9. Joker shop: Motley's carnival tent

### 9.1 The space (landscape 54×38)
A pocket-dimension carnival tent with Hollow Knight melancholy: harlequin canvas, lanterns, bunting of tiny cards, bells, candle-lit stalls, dark silhouettes around warm light. Left to right: the drop-in (top-left index), **wares** on a boardwalk, **Motley's** wagon stage, the **boon altar** (2 pedestals + Fool's Fortune), the exit tent-flap (bottom-right index). No enemies; Q/E/R do nothing; striking Motley makes him bark.

**Motley:** tall, thin, a belled three-pointed hat, two faces on one head that swivel: **comedy** (gold, grin) when Nil can afford the nearest ware, **tragedy** (silver) when not. **Variants:** Red Joker (crimson, gold), Black Joker (ink, silver), Loki's Joker (green, gold; serpent hat); same layout and stock.

### 9.2 Wares (5 pedestals, each with its own 24×24 medallion icon)

| Ware | Id | Price | Rule | Stock per shop |
|---|---|---|---|---|
| Heart Tonic | `heart-tonic` | 45 | +3 hearts at once (up to max) | 2 |
| Heart Vessel | `heart-vessel` | 110 | +1 max heart and heal 1 (cap 14) | 1 |
| Strength Draught | `strength-draught` | 70 | +10% damage for the run; at most 3 per run | 1 |
| Invincibility Potion | `invincibility-potion` | 60 | Carried (max 2); key **1** drinks: 5 s invulnerable, a gold aura | 1 |
| Death Defiance | `death-defiance` | 180 | Held (max 1); at 0 hearts revive at 3 with 2 s invulnerability and a burst pushing enemies 2 tiles | 1 |

Walk to a pedestal: a tooltip (icon, name, rule, price) appears; **F** buys. Can't afford it: the tag shakes, a kazoo honk, Motley turns tragic. Ineligible wares (cap reached) show "Sold out".

### 9.3 The boon altar and Fool's Fortune
- **Two boon pedestals:** 2 random eligible unowned boons at their own prices.
- **Fool's Fortune:** a jester-faced slot cabinet with 3 reels of boon emblems; **one pull per shop** at the average boon price (200). The result is drawn first (uniform among eligible unowned boons, the two on display included); reels stop at 1.6, 2.2 and 2.8 s, all on the result. Worth ≥ the price: fanfare and the comedy face. Cheaper: reel 3 slips past the priciest boon as a tease, a deflating kazoo, the tragedy face. A result shown on a pedestal marks it "Taken".

### 9.4 Barks (8–12 lines, pixel speech bubbles 2.5 s, a high sly gibberish voice)
First visit of a run, can't afford, purchase, Fortune jackpot, Fortune dud, Death Defiance bought, struck by Nil, leaving without buying. E.g. "A blank card at my counter? Business is business." · "Sold! No refunds, no regrets." · "The house weeps! Take it." · "Death is a debt. I sell extensions."

---

## 10. Ace sanctum (a Hades-style fountain room)

Portrait 31×43, one shared layout, skinned per suit: ♣ crystal grotto with a glowing pool; ♠ cloud temple with pearl columns; ♦ crimson shrine under rose-gold leaves; ♥ sunset terrace above the clouds. Symmetric, no enemies, god-rays, its own music. The exit is open from the start.

| Piece | Rule |
|---|---|
| Fountain | A gilded basin shaped like the suit's Ace pip, centre-bottom, statues pouring light-water. **F** drinks |
| Drink below max | **Heal 5** (to max): a deep **gulp**, a choir swell and chime, gold motes, a "+N" heart pop. The water drains; one use |
| Drink at full | A **wimpy high slurp and a deflating whistle**, no chime, a floating "…already full." The fountain is **not** used up |
| Chest | On a dais above the fountain (a short safe climb). **F** opens: a gold purse of `80 + 20 × tier` (tier 0–2) plus one random ware from Heart Tonic, Strength Draught (if under 3), Invincibility Potion (if under 2) or Heart Vessel (if under the cap); none eligible: +40 gold |

---

## 11. Economy and difficulty

### 11.1 Gold (the one currency; run only)

Number card clear `5 + 2r` (9 … 25) · court clear J 35, Q 40, K 45 and **+1 heart** · kill 1 (Elites 3; hatchlings, splits, summons 0) · urn (`urn`) 2–5, 0–2 per number level · seal 1 · Ace chest (§10) · Fafnir (§8.2).

**Targets** (`npm run sim:economy`, Phase 4): ≈ 600 gold at the first Joker (expected near card 18); 1,600–1,900 per run; 5–6 boons. Gold after the last Joker is unspendable by design (it makes Fafnir an early buy).

### 11.2 Difficulty
Levers: rank (size, setup, budget, roles, hazards; §5–§6), run position (HP tiers, §4.5), whole-heart damage and scarce healing (§3.3).

**Targets:** a skilled player loses 0.5–1 heart per number level and 2–3 per court; courts last 45–90 s; Void bosses 60–100 s; the God 3–5 min; a winning run 80–100 minutes. Reaching the Void should need fountains and some shop healing: tension, not grind. **No difficulty modes**; settings cover comfort (shake, reduced motion).

---

## 12. Biomes and palettes

### 12.1 What a biome kit supplies (`BiomeDef`, `src/schema/pack.ts`)
Palette ramps (dark → light), a fog colour, light colours and an ambient darkness; a 47-blob tileset (terrain, edge band, backwall); 3–4 parallax layers + foreground silhouettes; edge decor and props; ambient particles and background life; the traversal mechanics below; explore and combat songs. Sprites use the biome palette plus the universal colours (§12.6).

**Every hex lives in `src/content/palettes.ts`** (v1's palettes, reused as they are), drawn by `npm run palette:sheet` into `docs/art/palettes.png`. Below: mood, ramps by name, darkness.

### 12.2 ♣ Lanternroot Hollows: a near-black cave, cyan bioluminescence, amber lanterns
Enemies are light creatures in the dark. `CLUBS`: void, stone (indigo), moss (teal), biolume (cyan), amber, crystal (violet), root. **Darkness 0.75** (light matters, but enemies always glow).

Layers: far cavern pillars in fog with cyan pinpricks; mid root curtains and lantern-lit chapel ruins; foreground near-black roots and stalactites. Props: lanterns, pews, candle shrines, crystal geodes. Particles: cyan spores rising, drips.

| Mechanic | Glyph / entity | Rule |
|---|---|---|
| Glowbloom light-bridges | `glowbloom` + `+` cells | Striking a glowbloom lights 7 tiles around it for 6 s and turns its `+` cells into one-way platforms; re-strike to relight |
| Bounce mushrooms | `*` | Bounce pad |
| Lanterns | `lantern` | A light source, radius 6 tiles |
| Hazard: falling stalactites | `stalactite` | Shakes 0.4 s when Nil passes beneath (≤ 10 tiles), falls, 1 heart, pogo-able, regrows after 4 s |
| Liquid | `~` | Black water |

### 12.3 ♠ Pale Firmament: overcast, eerie white cloud terrain, grey-violet shadows, ink-black enemies
`SPADES`: sky, cloud, shadow (grey-violet), pearl, ink (enemies), violet, crimson (eyes), bronze (bells). **Darkness 0.15.** The darkest things on screen are the enemies.

Layers: endless cloud banks under a pale sun; floating pearl ruins and bell towers; dark cathedral spires in the foreground. Props: bells on gallows, broken statues, mourning candles. Particles: pale feathers.

| Mechanic | Glyph / entity | Rule |
|---|---|---|
| Dissolving clouds | `-` | Fades 0.8 s after Nil first stands on it, gone 3 s, reforms when clear |
| Updrafts | `&` | Updraft |
| Pogo bells | `bell` | A pogo surface; rings on every hit |
| Liquid | `~` | Ink mire |

### 12.4 ♦ Crimson Weald: a blood-maroon forest, torchlight, steel knights
`DIAMONDS`: shadow, foliage (maroon), bark, rose-gold, steel (knights), azure and gold (heraldry), torch. **Darkness 0.45.**

Layers: a dark treeline against crimson dusk; ruined castle walls with banners; near-black thorny foliage in front. Props: campfires, weapon racks, banners, fallen knights. Particles: falling crimson petals.

| Mechanic | Glyph / entity | Rule |
|---|---|---|
| Vines | `\|` | Grab while airborne (not holding S); W/S climb 4 tiles/s; Space jumps off (full jump + 6 tiles/s sideways); S + Space lets go |
| Swinging ropes | `rope` | 3–6 tiles; grab the end on contact; A/D pump (+15° per half-swing, max 60°); Space jumps off with the swing's velocity + 80% of a jump |
| Pendulum axes | `pendulum` | Period 2.4 s, amplitude 70°, 1 heart |
| Brambles | `^` | Spikes (bramble skin) |
| Liquid | `~` | Blood bog |

### 12.5 ♥ Ember Peaks: sunset sliding into violet dusk; flyers silhouetted against the sky
`HEARTS`: sky (dusk violet → sunset gold), rock, violet (silhouettes), snow, teal (flyers), ember, wood. **Darkness 0.3.**

Layers: the sunset gradient with violet ranges; cliffs with rope bridges and prayer flags; violet rock silhouettes in front. Props: prayer-flag poles, eyries, braziers. Particles: rising embers, a little snow.

| Mechanic | Glyph / entity | Rule |
|---|---|---|
| Wind gusts | `gust` (a zone) | Every 4 s: 0.8 s of telegraph streaks, then a 1.5 s horizontal push (12 tiles/s², max 6 tiles/s) |
| Thermals | `&` | Updraft (warm skin) |
| Crumbling ledges | `-` | Gives way 0.5 s after Nil first stands on it, gone 3 s, reforms |
| Hazard: falling rocks | `rockfall` | 0.6 s dust trickle, then rocks fall; 1 heart |

### 12.6 Special palettes

All in `src/content/palettes.ts`:
- **`VOID`:** black-violet with gold edges, void-fire, bone, blood, eye teal, the Dealer's ember. Darkness 0.6.
- **`SHOP`:** shared wood, candle-gold, ink and parchment, Motley's masks (comedy gold, tragedy silver); a canvas ramp per variant (Red, Black, Loki) and gilt or silver trim.
- **`TABLE`:** the demo's felt, room, walnut, brass, candles, the Dealer, the Midnight card back. Faces: parchment stock with a gilt-dark frame; ♥ ♦ in heart red `#c0263b`, ♠ ♣ in panel plum `#221a29`.
- **`UI`:** ink and plum panels, gilt, parchment text, status (heart, danger, heal), suit accents (always shown with the glyph).
- **`UNIVERSAL`** (any sprite): ink `#0d0a10`, hit flash white, **telegraph glint `#fff4c8`**, gold, damage pop.

### 12.7 Readability rules

| Rule | Value |
|---|---|
| Contrast | An enemy's body or outline reaches 3:1 against its biome's mid terrain colour and the backwall (checked by eye on the art sheet) |
| Accent | Every enemy has a rim light or an emissive accent (eyes, lantern, blade) |
| Telegraph | Every attack that can hurt Nil: a `#fff4c8` glint on the attacking part, an audio tell, a windup ≥ 54 ticks |
| Size classes | Largest body dimension: **S ≤ 16 px, M 24–40, L 48–80, XL ≥ 96** |
| Projectiles | ≥ 4 px, a 1-px dark outline, a shape unique to their enemy, never terrain-coloured |
| Hazards | Bright tips or a glowing surface |
| Planes | Far, mid and near layers fog toward the biome fog; gameplay is the nearest, highest-contrast plane. Foreground silhouettes never cover an enemy, hazard or pickup |

---

## 13. Enemies

### 13.1 Roles and rules

| Role | Base HP | Threat | Size | Default behaviour |
|---|---|---|---|---|
| Crawler | 20 | 1 | S | Patrols ledges; turns at walls and ledge ends |
| Flitter | 20 | 1.5 | S | Flies; a telegraphed dive or lunge |
| Ranged | 30 | 2 | M | Keeps its distance; telegraphed projectiles |
| Sentinel | 40 | 2.5 | M | Stationary; a periodic hazard (beam, bolt, zone) |
| Warden | 60 | 3 | M | A frontal shield; pogo it, hit it from behind, or break it with the Maul |
| Brute | 80 | 4 | L | A telegraphed charge or sweep, **heavy** (2 hearts) |
| Elite | 150 | 8 | L/XL | A champion: full kit + one signature move; heavies deal 2 |

- HP × tier. Contact damage 1. States: idle, aware, attack(s), hurt, death. **Aware** when Nil is in sight within 6 tiles (crawlers), 10 (others), 14 (Elites); loses interest after 4 s unseen and returns home.
- Enemies never respawn in a level and never walk off ledges unless designed to.
- Animations: idle 2–4, move 4–6, windup 2, attack 2–3, hurt 1, death 4 (master plan budget).
- Each suit mixes sizes: at least 2 S, 3 M and 1 L, plus the Elite. Defaults for numbers a row leaves out, hazard actors and Elites: `docs/BIOME_KIT.md` §4–§5.

### 13.2 ♣ Lanternroot Hollows (light creatures)

| Role | Enemy (`id`) | Size px | Moves (tell → action) | Twist / counterplay |
|---|---|---|---|---|
| Crawler | Glowmite (`glowmite`) | S 14×10 | Patrols 2.5 tiles/s | Dies in a light pulse (5 tiles, 3 s) |
| Flitter | Wisp (`wisp`) | S 12×12 | Drifts to Nil 2.5 tiles/s within 8. Dive: 0.5 s glint → 12 tiles/s for 1.2 s → 0.8 s hover (punish) | Douses its glow before diving; only the eye glint shows |
| Ranged | **Lantern Monk** (`lantern-monk`) | M 20×30 | §13.6 | Orbs leave pools of light |
| Sentinel | Prism Sentinel (`prism-sentinel`) | M 24×32 | Every 3 s: 0.6 s charge glint → 1 s laser along a fixed line | Beams refract off crystal props |
| Warden | Candlewarden (`candlewarden`) | M 26×34 | Patrols 1.5 tiles/s, lantern-shield forward. Shove: 0.6 s → pushes 2 tiles | Striking the shield flares it: Nil's light shrinks to 2 tiles for 2 s |
| Brute | Quartz Hulk (`quartz-hulk`) | L 48×44 | Walks 1.5. Charge: 0.7 s stamp + glint → 10 tiles/s ≤ 12 tiles, heavy; a wall stuns it 1.2 s | Wall hits throw 3 crystal shards (1 heart each) |
| Elite | Lantern Revenant (`lantern-revenant`) | L 56×64 | 2-hit combo (0.55 s), overhead slam (0.7 s, heavy), lantern throw (0.6 s, arcing) | **Lights Out:** 0.8 s gutter → the room's lights die for 4 s; it lunges, shown by its ember eye |

### 13.3 ♠ Pale Firmament (dark scythes and wraiths)

| Role | Enemy (`id`) | Size px | Moves | Twist / counterplay |
|---|---|---|---|---|
| Crawler | Inkling (`inkling`) | S 14×12 | Hops 1.5 tiles toward Nil every 0.8 s | Splits into 2 inklets (8 HP) on death |
| Flitter | Wraith (`wraith`) | S 16×16 | Floats 2 tiles/s through walls. Swipe: 0.5 s → 3-tile lunge | Intangible 1 s every 3 s (fades to outline) |
| Ranged | Scythe Acolyte (`scythe-acolyte`) | M 22×30 | Keeps 5–8 tiles. Boomerang scythe: 0.6 s → 7 tiles at 12 tiles/s and back | The returning scythe is a pogo surface |
| Sentinel | Gloom Totem (`gloom-totem`) | S 14×16 | Every 4 s: 0.6 s → a dark zone, radius 3, 1.5 s | Slows Nil 40%; no damage |
| Warden | Bell Warden (`bell-warden`) | M 28×36 | Patrols behind a funeral-bell shield | Ringing the bell: after 0.45 s, Nil within 2 tiles is stunned 0.5 s |
| Brute | Scythebearer (`scythebearer`) | L 52×56 | Walks 1.2. Sweep: 0.9 s → 180° arc, radius 4 tiles in front, heavy | The sweep dissolves cloud platforms it touches |
| Elite | Hollow Reaper (`hollow-reaper`) | L 64×72 | Teleports between ink pools (0.5 s pool tell); scythe combo (0.55 s); downward reap (0.7 s, heavy) | **Reaping Line:** 0.8 s tell → a full-width sweep at foot height. Jump it |

### 13.4 ♦ Crimson Weald (knights and archers)

| Role | Enemy (`id`) | Size px | Moves | Twist / counterplay |
|---|---|---|---|---|
| Crawler | Squire (`squire`) | S 14×16 | Patrols 2; jab after 0.45 s | Its buckler blocks the first hit it takes |
| Flitter | War Hawk (`war-hawk`) | S 16×12 | Circles high. Swoop: 0.6 s shadow + screech → 14 tiles/s dive → 1 s climb (punish) | Comes from off-screen; the shadow is the tell |
| Ranged | Longbow Archer (`longbow-archer`) | M 20×30 | Keeps 6–9 tiles. Draw 0.6 s (arrowhead glint) → arcing 3-arrow volley | Ducks behind cover between volleys; needs sight to fire |
| Sentinel | Ballista (`ballista`) | M 32×24 | Every 3.5 s: 1.0 s crank + glint → piercing bolt 20 tiles/s | Bolts stick in walls 3 s as one-way ledges |
| Warden | Shieldbearer (`shieldbearer`) | M 30×38 | Advances 1.2 behind a tower shield. Bash: 0.6 s | Pogo its helm, hit from behind, or Maul it |
| Brute | Lancer Knight (`lancer-knight`) | L 56×52 | Lance charge: 0.8 s (lowers lance, glint) → 11 tiles/s ≤ 14 tiles, heavy | A wall embeds the lance: stuck 1.0 s |
| Elite | Knight-Errant (`knight-errant`) | L 48×64 | 3-hit combo (0.5 s); parry stance (0.45 s blue flash; hitting it triggers a riposte); shield charge (0.6 s) | **Oath Charge:** three dashing thrusts, each after a 0.45 s glint |

### 13.5 ♥ Ember Peaks (flyers)

| Role | Enemy (`id`) | Size px | Moves | Twist / counterplay |
|---|---|---|---|---|
| Crawler | Cragling (`cragling`) | S 16×14 | Every 1.0 s: 0.45 s crouch glint → hops 2 tiles toward Nil (stops at ledges), headbutt on landing | Its landing triggers crumbling ledges |
| Flitter | Harpy (`harpy`) | S 16×16 | Hovers. Dive-bomb: 0.5 s screech → 13 tiles/s dive → 1.0 s grounded (punish) | Dives faster with a gust |
| Ranged | Ember Wyvern (`ember-wyvern`) | M 32×24 | Hovers 5–9 tiles. Fireball: 0.6 s throat glow → 9 tiles/s straight | Fireballs set rope bridges burning 2 s |
| Sentinel | Bellows Totem (`bellows-totem`) | M 24×36 | Every 3 s: 0.6 s inhale → a wind blast along a line, pushes 6 tiles, no damage | Placed where there is room to recover |
| Warden | Griffin Guard (`griffin-guard`) | M 32×32 | Flies, shield-wing toward Nil. Buffet: 0.6 s → pushes 2 tiles | Hit from above or behind; the Maul breaks the wing |
| Brute | Thunder Roc (`thunder-roc`) | L 64×48 | Swoop charge: 0.8 s rear + crackle → arc across the screen 12 tiles/s, heavy | Leaves a static trail 1.5 s (1 heart) |
| Elite | Storm Roc (`storm-roc`) | XL 96×64 | Wing gust (0.6 s), talon dive (0.7 s, heavy), feather volley (0.6 s) | **Eye of the Storm:** circles, then a lightning dive at a 0.8 s reticle |

### 13.6 Reference enemy: the Lantern Monk (Phase 2 builds it in full; the bar for all others)

| Aspect | Spec |
|---|---|
| Look | Hooded monk in pale crystal robes (`#b48cf0` `#7c4fc0`, hood shadow `#4b2a7a`), cyan eyes `#a8fff0`, a brass lantern (amber ramp) on a chain-staff, club sigils on the hem |
| Stats | M 20×30; 30 HP × tier; threat 2; contact 1 |
| Patrol / aware | 1.2 tiles/s within its range, never off ledges. Aware: faces Nil, keeps 5–8 tiles (backs off 1.6 when closer than 5, approaches 1.2 when farther than 8) |
| Lantern Lob | Windup 72 ticks: lantern overhead, glint, rising glass chime → one 8×8 light orb on a ballistic arc (gravity 30 tiles/s²) at Nil's position, apex ≥ 2 tiles above the higher of the two, ≈ 1.0 s flight; 1 heart |
| Recovery / cooldown | 0.5 s lantern lowered (punish) / 2.8 s between lobs |
| Twist | The orb bursts into a pool of light (radius 3, 2 s; harmless) |
| Interrupt | A hit during the windup cancels the throw; cooldown resets to 1.2 s |
| Pogo / death | Its hood is a pogo target / the lantern shatters into 6 cyan motes |
| Anims / cues | idle 4, move 6, windup 2, attack 2, recover 2, hurt 1, death 4 · `enemy.lantern-monk.tell / attack / impact / hurt / die` |

---

## 14. Courts (J, Q, K)

### 14.1 Rules
- **The face sets the mechanic; the suit adds** look, an arena hazard and one twist ("introducing every biome to every face").
- HP Jack 300, Queen 360, King 420, × tier (a little weaker than Void bosses).
- Landscape 70×50: a short antechamber from the drop-in, then an **open arena ≈ 40×18 tiles** (a camera room); the exit index stays sealed until the boss falls. No gate lock.
- A Hades-style title card ("THE LAMPLIT KNAVE") and a modest 160×5 bar. Defeat: gold (J 35, Q 40, K 45) and +1 heart.
- The demo's bot beat its Knave in 16 s: **lengthen idles and recoveries before raising HP.**

### 14.2 The shared boss state machine (courts and Void)

| State | Rule |
|---|---|
| intro | Title card ≈ 1.8 s (216 ticks); boss inactive; Heracles paused |
| idle | Per-boss gap between attacks (below) |
| choose | Weighted seeded pick from the phase's attacks; never the same twice in a row |
| windup | ≥ 54 ticks, glint + audio tell |
| active | Hitboxes live |
| recover | The punish window: readable and vulnerable |
| phase change | At an HP threshold: a 0.6 s roar (invulnerable; knocks an adjacent Nil back 3 tiles), the bar flashes |
| defeat | 0.5 s at 30% sim speed; shatter into cards; the exit opens |

### 14.3 Jack, the Knave (speed and deception)
L 32×48. Idle 54 ticks (40 in phase 2). Phase 2 at 50%.

| Attack | Windup | Active | Recover | Damage |
|---|---|---|---|---|
| Lunge | 72 (blade glint) | Dash-strike across the arena at 20 tiles/s, ≤ 100 ticks | 96 at the far side | 1 |
| Feint | 60 (a fake lunge) | 2-tile backstep, 3 card-daggers in a fan at 14 tiles/s | 60 | 1 each |
| Afterimages (phase 2) | — | 2 images repeat each attack 0.4 s and 0.8 s after him; images can't be hurt; the real one casts a shadow and glows | — | 1 |

### 14.4 Queen, the Matriarch (control, zones, summons)
L 48×64, hovering at the arena's back. Idle 50 (38 from cycle 2). Escalates per cycle.

| Element | Rule |
|---|---|
| Wards | 3 Wards of 30 HP (× tier); **immune while any stands** |
| Stun | Breaking the last Ward drops her, stunned, 600 ticks (5 s): the damage window |
| Reform | Wards reform (1.0 s shimmer) after 4 s in cycle 1, 3 s in cycle 2, 2 s after |
| Bullet fan | 0.6 s → 7 suit-shaped bullets in a 90° fan at 9 tiles/s, 1 heart each |
| Denial zones | 0.8 s glow → 2 floor zones 3×1 burn 3 s, 1 heart |
| Summons | Each cycle start: 2 of the suit's crawlers, max 2 alive |

### 14.5 King, the Sovereign (heavy, arena-shaking)
XL 72×96. Idle 60 (48 in phase 2). Phase 2 at 50%: the arena changes.

| Attack | Windup | Active | Recover | Damage |
|---|---|---|---|---|
| Ground Slam | 84 | Shockwave both ways along the floor at 12 tiles/s, 1 tile tall: jump it | Stuck 1.5 s | heavy |
| Overhead Cleave | 78 | A 3×4-tile arc in front | 0.6 s | heavy |
| Royal Decree | 96 (scepter up, bell tolls) | The suit's arena event | 1.0 s | by event |

Armoured front (frontal hits blocked unless the weapon breaks shields); his back takes normal damage; his **crown is a pogo target** and takes ×1.5.

### 14.6 The twelve courts

| Card | Id | Name | Arena hazard | Signature twist |
|---|---|---|---|---|
| J♣ | `lamplit-knave` | Lamplit Knave | Darkness lit by 4 lanterns | Afterimages are light that detonates after 2 s (radius 2); each lunge snuffs a lantern; striking one relights it |
| Q♣ | `queen-of-lanterns` | Queen of Lanterns | Pockets of darkness | Prism Wards linked by beams: a laser triangle to weave through |
| K♣ | `king-beneath` | King Beneath | Stalactites | Slams drop pogo-able stalactites; phase 2 goes dark, only his crown lit |
| J♠ | `pale-knave` | Pale Knave | Cloud banks | Lunges out of cloud; his daggers become boomerang scythe-daggers |
| Q♠ | `queen-of-mourning` | Queen of Mourning | Updraft columns | Bell Wards: each rung releases a wraith |
| K♠ | `king-of-the-pale-throne` | King of the Pale Throne | Dissolving cloud ledges | Phase 2 dissolves the floor into floating clouds; the cleave becomes a scythe sweep |
| J♦ | `crimson-knave` | Crimson Knave | Bramble edges | Parry stance (0.45 s blue flash): hitting it triggers a riposte; wait it out or pogo |
| Q♦ | `queen-of-thorns` | Queen of Thorns | Thorn vines creep across the floor each cycle | Rose-briar Wards; 2 archers on balconies |
| K♦ | `iron-oak-king` | Iron Oak King | A charge lane | A cavalry charge down the lane after a 0.8 s lane glow; phase 2 calls 2 squires |
| J♥ | `ember-knave` | Ember Knave | Thermals | Rides thermals, dive-lunges from above leaving fire trails (1.5 s) |
| Q♥ | `queen-of-skies` | Queen of Skies | Wind gusts | Kite Wards that fly; harpy calls |
| K♥ | `summit-king` | Summit King | Falling boulders | Phase 1 mounted on a roc (aerial passes, boulder drops); phase 2 dismounts with a wind slam |

---

## 15. The Void and the God of Spades

### 15.1 Void rules
4-card hand (§4.6). Arenas: full card landscape 70×50, black cards edged in gold, violet void-fire, floating card debris (Void palette §12.6). Each Void boss: **900 HP fixed (no tier)**, **2 phases** (phase 2 at 50%), a modest bar. A win heals 3 hearts. Ra deals 20%.

| Boss | Look | Phase 1 kit | Phase 2 adds |
|---|---|---|---|
| **Void Bishop** (`v-bishop`), L 48×72, levitates | Prelate of the Hollow Choir | **Censer swing** (0.6 s): slow-smoke arc 2 s (slows 40%). **Litany** (0.7 s chant): 3 expanding rune rings at 6 tiles/s, each with a gap. **Pillars of Judgment** (0.8 s target glow): 3 beam columns at Nil, heavy. **Excommunicate** (1.0 s glyph over Nil): seals a boon 8 s (§8.2; none owned → Litany) | 2 choir wisps (30 HP) that heal him 10 HP/s each until killed |
| **Void Cultist** (`v-cultist`), M 24×40 | The Thousand-Masked | **Blinks** between 4 candles (0.45 s smoke). **Dagger fan** (0.5 s): 5 daggers. **Tether** (0.7 s chain glint): get > 8 tiles away within 2 s or be pulled in for a stab. **Ritual:** kneels 6 s; deal 60 damage to interrupt, else a void spawn (M, 60 HP) | Blinks twice as often; a Ritual every cycle |
| **Void Horror** (`v-horror`), XL background colossus | That Which Sleeps Between Cards | HP shared by **3 eye stalks** (M 24×32) that open in 4 s windows (only open eyes take damage). **Tentacles** from ink-crack tells (0.6 s), 1 heart. **Gaze beam** (1.0 s eye glow) sweeps the arena over 2 s, heavy; pillars rise 0.5 s before it to hide behind | Tentacles double; the beam sweeps both ways |

### 15.2 The God of Spades (`god`)
Always the last card. "The Dealer": across the table, the silhouette was him. **2,700 HP, 3 phases**, a wide 220×7 bar with phase notches. XL 80×112, floating at the arena's back.

| Phase | Name | Mechanics |
|---|---|---|
| 1 (100–66%) | **The Deal** | Every 3.0 s he draws from his own 39-card deck (2–10 of every suit + J♠ Q♠ K♠). The card floats face-up 0.8 s (the telegraph) and resolves by suit, scaled by rank: ♣ light orbs × ⌈r/2⌉; ♠ wraith scythes × ⌈r/3⌉; ♦ an arrow volley of r arrows (8–10: a knight charge); ♥ harpy dive-bombers × ⌈r/3⌉; J♠/Q♠/K♠ a mini Lunge / Bullet fan / Ground Slam |
| 2 (66–33%) | **The Flip** | Gravity inverts every 12 s after a 1.5 s warning (the arena card's edge glows, a deep bell). Spade blades sweep every 4 s (0.6 s tell). The Deal continues at half rate |
| 3 (33–0%) | **The Last Hand** | The arena shrinks to 5 floating card platforms. He deals 5 face-down cards; each 6 s cycle one reveals the weak point (his hand reaching through) for 3 s: the only hurtbox. Every third cycle: the **Ace of Spades**, a blade sweeping the whole arena after a 1.5 s tell, one safe platform marked by a glowing card back |

Defeat: his deck shatters, "THE DEALER FALLS", a short credits roll, the summary.

---

## 16. Audio

### 16.1 Direction
Hollow Knight melancholy for exploring (sparse plucks, soft pads, music-box bells, low strings, echo); Hades drive for combat (driving drums, driven plucks, bass ostinato, odd meters). All original, rendered by our **SNES-like Web Audio sequencer** (pulse, triangle, saw, noise drums, pluck, pad, echo) from pattern data (`SongDef`).

### 16.2 Songs

| Id | Key, meter, tempo | Character |
|---|---|---|
| `table` | D minor, 3/4, 60 | Low pad, music box, hints of Nil's motif |
| `clubs` | D dorian, 6/8, 56 | Music box, harp-pluck, drips · combat: frame drums, driven plucks, bass |
| `spades` | E minor, 4/4, 70 | Airy pads, bells · combat: toms, pad hits, plucked ostinato |
| `diamonds` | G minor, 7/8, 92 | Cello-like saw, pizzicato · combat: martial snare, plucks, bass |
| `hearts` | C minor→mixolydian, 6/8, 84 | Brass-like swells, wind · combat: big drums, distorted plucks |
| `shop` | B♭ major, 3/4, 132 | **Motley's carnival waltz** |
| `fountain` | F lydian, 3/4, 60 | Serene harp and choir pad |
| `court` | suit key, 7/8, 120 | One driving theme, re-voiced per suit |
| `void` / `god` | C♯ phrygian, 4/4, 60 / D minor, 76→100 | Organ pad and drone / the Dealer motif escalating per phase |

- Biome songs register as `<id>.explore` and `<id>.combat` (`clubs.explore`): combat fades in over 1.5 s when an aware enemy is within 12 tiles, out over 4 s after.
- **Motifs:** Nil, a 4-note "deal" (1, ♭3, 2, 5: three quick, one held); the Dealer, a slow 5, 4, ♭3, 1; Motley, a waltz with chromatic grace notes.

### 16.3 SFX
Procedural (the demo's `sfx.ts` + a small synth); real files later override by id. Ids `<domain>.<id>[.<event>]`, falling back through the family (`enemy.lantern-monk.tell` → `enemy.ranged.tell` → `enemy.tell`).

| Domain | Cues (at least) |
|---|---|
| `table` | riffle tick/burst, snap, slide, flip, whoosh, wash, gather, discard, holo chime |
| `player` | step, jump, double jump, land, dash, slash ×3, hit, kill, pogo, hurt, death, drop-in, drink |
| `weapon`, `ability` | swing and hit per weapon, maul slam, darts, lunge, shatter; valkyrie, zeus, ra |
| `level` | seal break, **last seal** (choir swell), exit open, gate, crumble, cloud, bounce, updraft, glowbloom, stalactite, gust, rope, urn, coin |
| `enemy`, `boss` | tell, attack, impact, hurt, die; stinger, roar, defeat |
| `shop`, `reel` | bells, buy, can't-afford kazoo, reel tick/stop, jackpot, dud, Motley voice; prism whispers, chimes |
| `sanctum` | **`fountain.gulp`** + choir; **`fountain.sip`** (wimpy high slurp + deflating whistle); drain; chest |
| `ui`, `run` | hover, click, open, close, error, boon fanfare, toast; start roll, death sting, victory |

A slash hit layers a click, a thump, a metallic ring and a noise tail, synced to hit-stop (Hollow Knight weight); UI, fanfares and stingers are crisp and brassy (Hades punch). Buses master, music, sfx, ui; music ducks 6 dB for 0.25 s under big hits, 9 dB under title cards.

---

## 17. UI and HUD

### 17.1 Style
Pixel UI on the 640×360 grid. Ink panels with gilt 9-slice frames, parchment text, suit accents. Fonts at native sizes or integer multiples: **Jacquarda Bastarda 9** (titles), **Pixelify Sans** (body), **Silkscreen** (HUD, key caps). Text ≥ 2× gets a 1-px gilt-dark shadow; 1× text over the game an ink shadow. The table caption keeps the demo's **ink brush-sweep** (0.55 s, then a gilt hairline 0.3 s); buttons are small cards with key caps. Honours reduced motion.

### 17.2 HUD (8 px margins)

| Place | Content |
|---|---|
| Top-left | Hearts (9×8 gilded suit-hearts that crack when lost), Death Defiance card if held; coin + gold below |
| Top-right | Card badge (16×22 mini card, "IV ♣"), tier pips 1–3, "31/54"; the objective chip ("Seals 3/7", "The way is open") and the seal arrow when ≤ 2 remain |
| Top-centre | Boss bar: 160×5 with the name (courts, Void); 220×7 with phase notches (the God) |
| Bottom-left | Q/E/R card slots (cooldown sweep, ready flash, "sealed", "unclaimed"); potions with key 1; the weapon icon |
| Bottom-right | Owned boons, 12×16 mini icons, 7 per row |
| Other | Level banner 1.5 s ("IV ♣ · The Ambush"); "+5" heart and "+9" gold pops, "CRIT"; toasts 2 s |

**Card labels:** II–X, J, Q, K, A + suit glyph; "Red Joker", "Black Joker", "Loki's Joker"; "The Rules"; "Void I–III", "The God of Spades".

### 17.3 Screens
- **Pause** (Esc): Resume, Settings, Abandon run. **Settings:** master/music/sfx (80/70/80%), shake 0–100%, reduced motion, fullscreen.
- **Run status** (Tab): cards left, tier, gold, boons with rules and cooldowns, potions, Death Defiance, Norns' upcoming cards; never the hidden order.
- **Boss title card:** brush sweep, title at 2×, subtitle, stinger; lasts the intro.
- **Run summary:** "THE HOUSE WINS" / "THE DEALER FALLS"; cards n/54, Void n/4, a strip of cleared cards, boons, gold, time, seed, the cause ("Felled by the Lantern Monk on IV ♣"), an epitaph. Continue → table.
- **Overlays:** shop tooltip, Fool's Fortune, Prism Reel, the RULES face.
- **UI kit** (Phase 2 builds, UIAUDIO polishes): Panel, CardButton, KeyCap, Tooltip, Bar, IconSlot, Toast, Banner, Floater, Prompt, Slider, Toggle.

---

## Appendix A: requirements traceability

Every sentence of `docs/reference/ORIGINAL_PROMPT.md` §1–§7 → its §. P*n* = sentence *n* of the prompt (§1).

| Sentences | Requirement (abridged) | Where |
|---|---|---|
| P1–P2 | Deck on page load, prompted to shuffle; physics; draw cards | §4.1–§4.3 |
| P3, P9 | Every drawn card is a fixed level, the instructions card included | §5, §6, §4.4 |
| P4–P7 | Retro 16-bit or cozy 3D; 3D physics table + 2D 16/32-bit platformer; "you decide" | §0, §1.3 |
| P8, P38, P51 | Hollow Knight + Hades + 16-bit indie; Hades elements; HK look with a splash of Hades | §1.1, §12 |
| P10–P11 | Instructions card only on first load; save in memory for now | §4.4; `src/sim/save.ts` |
| P12 | Game-design and 3D physics skills | `.claude/skills/` |
| P13–P14 | First card flipped by hand; the character drops in; simple roguelike platformer levels | §4.1, §5.2 |
| P15–P17 | The card means something; 2–10 are setups/enemies; "brainstorm" | §6 |
| P18–P22 | Suits are biomes: ♣ night cave, light enemies; ♠ white clouds, dark scythes and wraiths; ♦ maroon forest, knights and archers; ♥ sunset mountain, flyers | §12, §13 |
| P23, P35–P37 | Aces are treasure rooms; a Hades-like fountain heals ≈ 5; a wimpy sip at full health | §10, §16.3 |
| P24–P26, P47 | Joker shops: health, strength, potions, Death Defiance (1 held, 3 hearts), 5 s invincibility, 13 boons from the CSV | §9.2, §8, §4.5 |
| P27–P29 | Void hand ending with the God of Spades; Bishop, Cultist, Horror; modest bars; semi-mini | §4.6, §15 (4 cards: user, 2026-12-03), §17.2 |
| P30–P34 | Shop sells items + boons; 2 random boons + a gamble at the average price; varied prices; an icon per item; jester theme | §9, §8.1, §11.1 |
| P39–P40 | Higher numbers harder; enemy HP +50% every 18 levels | §6, §11.2, §4.5 |
| P41–P43 | Platformer feel; every level card-shaped; scenery and movement; unique enemies | §3, §5, §12, §13 |
| P44–P45 | J/Q/K minibosses (a bit weaker); the face sets the mechanic, the biome is cosmetic + a twist | §14 |
| P46, P48, P56 | Plan extra; desktop, "the best choice"; process | §0 |
| P49–P50 | Normal movement; Q/E recharging boons, R Ra; standard dash; double jump on Space | §2.2, §8.2 |
| P52–P53 | Mysterious anti-hero; enemies easy to see, large and small | §2.1, §12.7, §13.1 |
| P54–P55 | Holo cards (2–10, 20%) change the weapon; a quick, mystical slot reel | §4.5, §7.3 |
| §2 | 16/32-bit art; mimic the shuffle; 4 phases; context in files | §0, §4.2, `CLAUDE.md` |
| §3 | Simple and sleek; altered art, "its own"; 2 smallest, 11 full; HK but darker | §1, §5.1 |
| §4 | Answers: 4-card Void, 8 streams, engine, Fūjin | §0, §4.6, §8.2 |
| §5 | HK/Hades music and SFX; levels full; the progress rule | §16, §5.3, `CLAUDE.md` |
| §6 | Branches; fun, simple, pretty, smooth | `ARCHITECTURE.md` §12, §1.2 |
| §7 | Use and take influence from the sample packs, not bedrock io | §1.3, `ART_SOURCES.md` |
| v1 24–29 | Four core files | Repo root |
