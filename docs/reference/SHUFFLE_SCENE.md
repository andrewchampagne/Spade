# SPADE — Card-shuffle table scene (handoff summary)

Purpose: a compact brief so another model can **keep, restyle or rebuild** the opening "Shuffle the deck" screen.
The user likes this part of the rough draft a lot, so preserve its feel. Everything below is verified against the code
in `C:\dev\Spade` (run `npm run dev`, open `http://127.0.0.1:5173/`). Longer design intent: `docs/GDD.md §3, §16.4`, `docs/ART_BIBLE.md`.

## 1. What the player sees and does

A dark, candlelit parlor, seen from above and slightly in front (camera at (0, 41, 41), FOV 40, looking at (0, 0, 1)).
A single **foil-backed card deck** sits on midnight-blue velvet. A caption fades up in the lower third:

> *Shuffle the deck.*
> Drag the deck sideways to riffle it, or wash it across the felt.
> `[ RIFFLE  R ]  [ WASH  W ]`

Flow (`src/game/Game.ts`, phases BOOT → TABLE_IDLE → SHUFFLING → SQUARED → AWAIT_FIRST_DRAW):

1. **Riffle** (button, key `R`, or drag the deck sideways): deck splits in two packets, each tilts inner-edge-down, the cards
   bend, then drop interleaved into one stack, which squares up with a snap.
2. **Wash** (button / `W`): the deck spills into a loose, shallow spread of ~3 overlapping layers; the player holds the mouse and
   sweeps with an invisible "palm" so real physics scatters the cards. `Gather` / `G` scoops them back into a stack.
3. After any shuffle the caption becomes *"The deck is ready. Shuffle again, or draw your first card."* and a **Draw a card `D`**
   button appears. The player drags the top card off the deck; it flips by hand (roll 180° about its long axis) to the reveal spot.
   A fresh profile gets a RULES card floated down onto the top first (0.9 s, tumbling in).
4. Cleared cards are tossed with flutter physics onto a discard pile to the right, showing a snapshot of the level they held.

Hover cursor: `grab` over the deck, `grabbing` while riffling/holding, `pointer` over the two props. The camera gently drifts
toward the cursor (±2.2 x, ±1.2 y, eased at rate 2.5/s).

## 2. Graphics summary (what makes it look good)

**World.** Walnut table with procedural wood grain (simplex noise rings, brown), a **midnight-blue velvet felt** (`#121a3a`,
sheen `#3c4f9a`, fuzzy sheen material + noise normal map) inside a **gold trim** line and walnut rim. Background `#050308`,
fog 160→420. Far walls almost invisible; a **starry night window** (`#0B1430`) behind a faint **dealer silhouette** (`#050508`,
two dim eyes `#FFD9A0`) at the far end.

**Light.** Everything is warm candle against cool dark: 3 brass-holder **candles** with dripping wax and flickering
point lights (intensity ×(1 ± 0.22) noise), one shadow-casting warm key spot (`#FFB070`, intensity 7000, flicker ±8 %, from
(-34, 70, 16)), cool hemisphere fill (`#2A3A80` over `#120806`, 0.3), and a code-built **PMREM candle-room environment**
(intensity 0.35) so the foil reflects. ~380 drifting **dust motes** float in the light. Flames are camera-facing HDR teardrop
quads with noise flicker; **bloom only triggers on emissives > 1.0**.

**Post stack** (`src/render/compositor.ts`): half-float composer → selective bloom (threshold 1.0, intensity 1.25, mipmap blur) →
AgX tone mapping → per-world colour LUT → vignette (offset 0.32, darkness 0.62) → film grain. Chromatic aberration is a separate pass,
off at rest.

**The cards** (`src/scenes/table/cards/`): 6.3 × 8.8 cm, rounded corners (r 0.45), ~0.06 thick. One `InstancedMesh` for all 55 cards
(3 material groups: back / face / edge). Custom GLSL **cylindrical bend** (`BEND_GLSL`) curves a card along its length, used for riffle
spring, flip arcs, and *flutter* when a card falls fast. Backs are a **procedural foil filigree** (`backArt.ts`: colour map + foil mask
→ metalness/roughness, Sobel-emboss normal, noise iridescence thickness, view-dependent glitter) with a central spade; six palettes
(`back_midnight` default: base `#101a3c`→`#060a1c`, foil `#d9b25e`; crimson, jade, ivory, obsidian, starglass). Faces are drawn at runtime
on canvas (`faceArt.ts`) in Cinzel / Cormorant Garamond fonts, with a 256×358 texture array for the stack and a hi-res canvas for the
active card.

**Props on the table:** left = **Inkwell Altar** (ink-well lathe bottle, curved quill, Umbra droplet, spade shape; clickable); right =
**Wardrobe** (porcelain spade mask with ember eyes + card-back rack; clickable). Both emit `propClick`.

**UI overlay** (`src/ui/TablePrompt.tsx`, `app.css`, `theme.css`): the one bold motif is the **ink brush-sweep** behind the caption
(radial dark gradient scaling in from the left over 0.55 s, then a thin gilt hairline drawing in under it). Caption is italic
Cormorant Garamond ~34 px in parchment `#ECDFC2`; subtitle ~20 px `#B7A888`. Buttons are **small cards** (`.card-btn`: Cinzel caps,
ink-violet gradient `#221a29→#120e16`, gilt border `#7a5a24`, double inset gilt frame that brightens to `#F0D38A` on hover, hotkey
in a `<kbd>`). Tokens: ink `#0d0a10`, gilt `#c9a352`, gilt-bright `#f0d38a`, parch `#ecdfc2`. Respects `prefers-reduced-motion`.

## 3. Behaviour and timing worth keeping

| Piece | Details |
|---|---|
| Layout (cm) | deck (-9, 0, -1) · discard (13, 0, -2) · reveal (1.5, 0, 9.5) · altar (-30, 0, -6) · wardrobe (31, 0, -9) |
| Riffle split | packets move ±4.6 cm sideways, tilt 0.22 rad, lift 0.6; auto-riffle: split over 0.32 s, bend 0.3→0.55 s, release at 0.62 s |
| Riffle drop | per-card interval 12–30 ms (faster drag → faster), 80 ms arcs of 0.6 cm, then 0.25 s square-up and a `cardSnap`. Releasing with <35 % split just snaps back, deck untouched |
| Wash spill | `shuffle/spill.ts`: 5×4 grid, 11 cm cells, half-cell offsets per layer, +0.07 cm per layer, random yaw; cards arc 1.5 cm in over ~0.7 s, then switch to dynamic physics |
| Gather | each card arcs 3–5 cm over 0.45 s, staggered over 0.5 s, then square in 0.12 s |
| Draw/flip | hold = PD-controlled grab; release >9 cm from deck (or a flick) draws it; flip 0.6–0.7 s, arc 6 cm, roll π, easeInOut |
| Discard | toss with velocity ≈ (dx·3.4, 105, dz·3.4) cm/s and mostly yaw spin so it lands face-up |
| Physics | Rapier, cm units, gravity −981, 120 Hz, 8 solver iterations, fake aerodynamic flutter. Modes: `dynamic`, `script` (kinematic, no collisions), `frozen` (fixed body). The squared deck is frozen because 54 stacked thin dynamic boxes sink; order is owned by game logic, never read back from physics |
| Sim order | `src/sim/deck/deck.ts`: riffle = Gilbert–Shannon–Reeds (cut ~ Binomial(n,½)); wash = full Fisher–Yates. The 3D animation just visualises the sim result. Seeded RNG, re-mixed per shuffle |
| Audio | all procedural (`src/audio/sfx.ts`): `riffleBurst` (a filtered-noise tick per card), `cardSnap`, `cardSlide`, `cardFlip`, `whoosh` |

## 4. File map

| Concern | File |
|---|---|
| Scene, input, choreography, tweens | `src/scenes/table/TableScene.ts` |
| Parlor: felt, candles, window, dealer, dust, altar, wardrobe | `src/scenes/table/props.ts` |
| Card geometry + bend shader | `src/scenes/table/cards/geometry.ts` |
| Instanced deck + active card | `src/scenes/table/cards/deckMesh.ts` |
| Foil back / faces / pips | `cards/backArt.ts`, `cards/faceArt.ts`, `cards/pips.ts` |
| Physics (Rapier) | `src/scenes/table/physics/cardPhysics.ts` |
| Wash spill layout | `src/scenes/table/shuffle/spill.ts` |
| Game flow and prompts | `src/game/Game.ts` (`promptIdle`, `doRiffle`, `doWash`, `doGather`, `beginDraw`) |
| Prompt UI + theme | `src/ui/TablePrompt.tsx`, `src/ui/app.css`, `src/ui/theme.css` |
| Post-processing | `src/render/compositor.ts` |
| Shuffle logic + tests | `src/sim/deck/deck.ts`, `tests/unit/deck.test.ts`, `tests/unit/cardPhysics.test.ts` |

Useful URLs: `?suit=C` (Clubs-only deck), `?card=XX` (jump to a level). Typecheck/tests: `npm run typecheck`, `npm test`.

## 5. Known rough edges and decisions

- The wash uses a light weighted "palm" disc, not a dominant cylinder (a heavy one crushed cards through the table).
- Do **not** make the whole deck dynamic while squared; keep the frozen-stack approach.
- Card back, felt colour and palette are cosmetics (4 felts: midnight, emerald, oxblood, plum); defaults are the ones described here.
- Everything outside this screen (platformer levels, HUD, boons) is separate; this scene only exposes events
  (`riffleDone`, `gathered`, `drawn`, `revealed`, `discarded`, `propClick`).
- If rebuilding in another stack, the two things to carry over are the **look** (§2) and the **feel** (§3 timings and the "shuffle is
  physical but the RNG owns order" rule).
