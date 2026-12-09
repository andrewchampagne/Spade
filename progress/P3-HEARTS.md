# P3-HEARTS: progress

The stream's living status (brief: `docs/phases/PHASE_3_HEARTS.md`; **the user's 2026-12-09 direction below replaces its Ember Peaks look and flyer roster**). **Start every session at the Handoff block.** Branch `p3/hearts` (session 1 from `main` 54875e6, in the worktree `.claude/worktrees/hearts-cards-stages-design-a93f58`); dev port **5194**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Session 1 (2026-12-09). The user: "design the stages, backgrounds, and enemies for the hearts cards, but only worry about stages 2-4 for now. i just want to use those to test the enemies. make sure the enemies have clean visuals and are mostly beast focused. they move quick and are large, and not many flyers. the terrain is mostly flat and trees are in the background in an overwhelming masterpiece." Done: T01 design, T02 biome kit + the four tree planes, T03 Duskwolf and T04 Tuskboar (a builder, 301302b), T07 2H. A builder is on T05 Hornowl + T06 Cinderback (its own commit). |
| **Last completed** | T02 + T07: the Heartwood kit (`assets/hearts/kit.ts`, `backdrops.ts`, `grids/hearts-decor.grid.ts`), `biome.ts`, and 2♥ "The Wolf Run" (46×17, snapped in game). |
| **Next task** | T08: 3♥ "The Root Stair" (`terraces`, ≈ 44×28, 3 seals, owl + crawler slots ≈ 7; theme table); `levels:check`, previews at 3 seeds, an in-game snap. Then T09 4♥ (`hollow`, the glade's 2 waves, Cinderback). Review the builder's T05/T06 report and sheets when it lands; log its numbers. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run art:build`; dev on **5194**: `?card=2H&seed=1&skipShuffle`. Backdrop composites: `artifacts/scratch/preview-hearts.ts` (gitignored; args out ox oy floorTop scale rows). |
| **Gotchas** | ONE subagent at a time, effort **xhigh**, each wraps at ~50% context; light playtesting (the user plays). Builders commit with a pathspec, never `-a`. Never import another stream's files (copy). Never stop 5173/5180/5187–5193/5195–5198; never push. The rank 2–4 air cap (650) keeps the ♥ floors near screen row 252 (camera centred): the backdrops' feet and horizon sit there (Decisions). Props (`PropDef`) and particles other than `spores` are not drawn by the view yet (CLUBS Request #10). |

## The user's direction (2026-12-09) and what it changes

The brief's ♥ was **Ember Peaks**: sunset mountains, rope bridges, flyers against the sky (Cragling, Harpy, Ember Wyvern, Bellows Totem, Griffin Guard, Thunder Roc, Storm Roc). The user now wants **beasts** (quick, large, few flyers), **mostly flat terrain** and **trees in the background "in an overwhelming masterpiece"**. So ♥ becomes **The Heartwood** (the ♥ weapon is the Heartwood Staff): the same `HEARTS` palette (sunset sky, violet, rock, ember, teal, snow), now an ancient forest of colossal trees at sunset. The rank setups, seals, index gate and budgets are unchanged.

## The look: ♥ The Heartwood

An ancient forest of **colossal trees at sunset**: trunks wider than the screen is tall rise out of sight above a fiery autumn canopy; the low sun pours gold through the gaps in god-rays; rose haze fills the depths. Warm world, **cool beasts**: every creature is teal-furred (the palette's cool complement, so it pops against the warm forest) with **ember eyes and ember markings** (its emissive accent), outlined in its own darkest teal.

- **Value plan** (BIBLE §12.7 planes): sky and sun lightest → far trunks rose → mid trunks plum with coral rims → near trunks deep plum-violet with ember rims → the gameplay floor darkest (dark earth under a bright leaf-litter lip). Beasts mid teal with light teal and snow highlights: hue contrast against every plane, value contrast from the outline and rims.
- **Light:** darkness 0.25 (golden hour), warm gold light colours; the ambient is the deep violet.
- **Particles:** `embers` and `petals` declared (falling leaves) for when the view draws them.

## Roster (the user: "mostly beast focused ... quick and large ... not many flyers")

Ids replace the brief's flyers in `src/content/roster.ts` (applied at the user's ask, as ♠ Requests #1–#3 and ♦ #16 were). One flyer in the seven. All M or larger (the user: "large"; BIBLE §13.1's "at least 2 S" yields). Numbers are starting values; the code owns them once written.

| Role (rank) | Id | Beast | Size, frame | Moves (tell → action) | Twist / counterplay |
|---|---|---|---|---|---|
| Crawler (2) | `duskwolf` | **Duskwolf**: a lean teal-grey wolf, snow ruff, ember eyes | M ≈ 40×22, 64×36 | Prowls 2.5; aware (8) it lopes at 7 to ≈ 4 tiles. **Pounce:** 60-tick crouch (hackles up, fang glint) → a long low leap onto Nil's mark (≤ 6 tiles, 14 tiles/s) → lands in a skid (0.6 s punish) | Hunts in pairs on the pack token: one pounce at a time. Jump or dash through the leap; hit the skid |
| Crawler (2) | `tuskboar` | **Tuskboar**: a hulking dark-teal boar, an ember bristle crest, snow tusks | L ≈ 50×30, 80×40 | Roots 1.5; aware (9) it squares up. **Charge:** 66-tick hoof-scrape (head down, tusk glint) → a straight charge at 15 through and past Nil (≤ 12 tiles), a skid | A wall stuns it 1.2 s (dazed: free hits). Jump the charge |
| Flitter (3) | `hornowl` | **Hornowl**: a great horned owl, teal plumage, a pale face disc, ember eyes | L (wingspan ≈ 56), 64×48 | Glides 4–5 tiles up. **Swoop:** 60-tick wing-flare (eye glint) and a ground shadow → a curved dive through Nil's mark at 14, skimming low → a slow climb back (punish) | The only flyer; silent but for the flare. Its shadow marks the dive |
| Ranged (4) | `cinderback` | **Cinderback**: a long teal salamander with glowing ember spots | L ≈ 48×16, 64×28 | Scurries at 6 to keep 5–9 tiles, darts away when Nil closes to 3. **Spit:** 66-tick rear-up (throat and spots flare, glint) → a fan of 3 arcing cinder globs (one at Nil, one short, one long) | Its back is a pogo target; corner it |
| Sentinel (5) | `bellows-toad` | **Bellows Toad**: a squat giant toad, a glowing throat sac | L ≈ 48×36 | Every 3 s: 66-tick inflate → a croak shockwave rolling along the floor both ways | Jump the wave; placed on open floor |
| Warden (6) | `ironhorn-ram` | **Ironhorn Ram**: curled horns as a frontal shield | L ≈ 48×40 | Advances 2. **Butt:** 60-tick head-lower → a 3-tile lunge, pushes 3 tiles | Horns block from the front: pogo its back, hit from behind, the Hammer cracks the horns |
| Brute (8) | `ember-bear` | **Ember Bear**: a towering bear, an ember mane | L ≈ 72×56 | Lumbers 2. **Maul:** 80-tick rear-up (mane flares, claw glint) → a slam and a ground quake ±4 tiles, heavy (2) | Get out of the quake; punish the slow rise |
| Elite (10) | `elder-hart` | **The Elder Hart**: a colossal stag, antlers like burning boughs | XL ≈ 96×88 | Antler charge (0.6 s), hoof quake (0.7 s, heavy), antler sweep (0.6 s) | **The Wild Hunt:** a bellow, then ember wolf-spirits race along the floor (jump them) |
| Hazard | `rockfall` | Re-skinned **Branchfall**: a creaking bough drops (id kept) | S | 0.6 s creak and leaf trickle → a bough falls, 1 heart | Brief §5 |

Built this session: **Duskwolf, Tuskboar, Hornowl, Cinderback** (the roles ranks 2–4 use). The rest are designs for later sessions.

## Theme table (2–4 built now; the user: "only worry about stages 2-4 for now"; BIBLE §5.5, §6.1)

Combat first, as ♠ and ♦ learned: long flat floors where the beasts run (walkers never climb a step), the camera holding each fight (≤ ≈ 20 rows), out of doors (`:` air so the trees show), the gate visible from its approach. 5–10 keep the shapes `hollow`/`terraces`/`gallery` from repeating on consecutive ranks.

| Rank | Name | `shape` | Setup and new role | Landmark | Signature feature | Plan |
|---|---|---|---|---|---|---|
| 2 | **The Wolf Run** | `gallery` | Pilgrim's Path; crawler (Duskwolf, Tuskboar) | The Fallen Giant: a colossal fallen trunk the road passes under | **Rotten logs** (`-`, crumbling): over a shallow root hollow (a fall costs a walk back), then over a bramble ditch (mild stakes) | ≈ 48×18 west → east; 2 seals; 4 crawler slots |
| 3 | **The Root Stair** | `terraces` | The Ascent; flitter (Hornowl) | The Elder Stump crowning the top tier | **Wide flat root tiers** stepping up (each a fight floor), owls swooping over them; from the crown, one long drop to the gate | ≈ 44×28; 3 seals; owl + crawler slots (≈ 7) |
| 4 | **The Hart's Glade** | `hollow` | The Ambush (the glade's seal locks it, 2 waves); ranged (Cinderback) | The ring of root-arches around the glade | **Fallen-log perches** (`=`) around the clearing: get above a charge, then drop on the pack | ≈ 46×22; 4 seals; slots + 2 waves (≈ 10) |

## Texture plan (colours `HEARTS` only, plus the universal ink and glint)

| # | Sheet | What | Scroll |
|---|---|---|---|
| 1 | `hearts-tiles` (47-blob, shared painter) + `hearts-mech` | Dark earth (rock 0–2) under a leaf-litter lip (ember, coral, gold); violet backwall; log planks, bramble spikes (ember tips), rotten logs | — |
| 2 | `hearts-far` | The sunset sky in dithered bands (violet → rose → coral → gold), the great low sun in its halo, god-rays fanning from it, the farthest rank of colossal trunks dissolving into the glow | 0.08 |
| 3 | `hearts-deep` | A rank of colossal trunks in rose haze, their crowns lost in a sunlit canopy, light falling between them | 0.18 |
| 4 | `hearts-mid` | Giant plum trunks with coral rims, heavy ember-and-gold autumn canopy, hanging moss, dithered light shafts | 0.35 |
| 5 | `hearts-near` | Titanic violet trunks (wider than the screen is tall) with ridged bark, buttress roots and ember rims; ferns at their feet; the dark canopy ceiling with lit leaf edges | 0.6 |
| 6 | ~~`hearts-fg`~~ | Dropped (T02): the view lays the strip along a level's floor and ceiling, and on the ♥ floors it only scratched the ground | — |
| 7 | `hearts-decor` | Edge decor: grass, ferns, mushrooms and fallen leaves on top; hanging roots below; moss on the sides | — |
| 8 | `hearts-<beast>` | The four beasts on the animation kit (`assets/core/animkit.ts`), ≤ 12 colours each | — |

## Checklist

**Biome kit**
- [x] T01 the design (this file) and the roster rows (the user's ask)
- [x] T02 tileset, backwall, bound; the four tree planes (no fg); decor; light (`H` registered)
- [ ] Skins for the framework pieces and mechanics; the `rockfall` Branchfall; rank-7 threat, nest, bearer (later)

**Enemies** (one file each in `src/content/hearts/enemies/`, brain + view; sheet + glow; cues `enemy.<id>.*`; tests with `tests/helpers/actor.ts`: every windup ≥ 54 ticks with a glint, the twist, determinism; sheet reviewed)
- [x] T03 Duskwolf (crawler, 2)
- [x] T04 Tuskboar (crawler, 2)
- [ ] T05 Hornowl (flitter, 3)
- [ ] T06 Cinderback (ranged, 4)
- [ ] Later: Bellows Toad, Ironhorn Ram, Ember Bear, the Elder Hart

**Levels** (each: `levels:check` green, previews at 3 seeds, an in-game snap; the user plays them)
- [x] Theme table (2–4 above)
- [x] T07 2H "The Wolf Run"
- [ ] T08 3H
- [ ] T09 4H
- [ ] Later: 5H–10H, the Ace sanctum skin, the gate (brief §7)

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | `src/content/roster.ts`: the ♥ rows become the Heartwood beasts (`duskwolf`, `tuskboar`, `hornowl`, `cinderback`, `bellows-toad`, `ironhorn-ram`, `ember-bear`, `elder-hart`); `tests/unit/audio.test.ts` names the new ranged and flitter ids | The user's ask (beasts, not flyers) | High | Applied (T01, the user's ask) |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-09 | ♥ is **The Heartwood**: colossal trees at sunset, flat floors, beasts (the user's ask); `HEARTS` palette unchanged | This file |
| 2026-12-09 | Cool teal beasts with ember accents against the warm forest (readability by hue) | Look, roster |
| 2026-12-09 | All ♥ foes M or larger; one flyer (the Hornowl) | Roster |
| 2026-12-09 | Backdrops composed around their middle (the camera-centred view of small levels): the sun at the screen's centre (row 190), the horizon 222, the trunks' feet 234/250/266, the canopy opening above the sun; trunks shaded as one silhouette per plane, rims toward the sun scaled by its glow | `assets/hearts/backdrops.ts` |
| 2026-12-09 | No foreground strip (it scratched the thick floors); clean visuals first | `biome.ts` |
| 2026-12-09 | Duskwolf as built (T03): HP 24, gold 1, threat 1, hitbox 30×20; prowl 2.5, sees 9, lopes 7 to 4.5 tiles; a 60-tick crouch (glint at 57), a leap onto the floor under Nil's mark 1.5–6 tiles (≥ 0.7 tiles high, ≈ 14 tiles/s), up to 3.2 tiles onto ledges; jaws live in the air; a 72-tick skid (turns at 46); a hit in the crouch cancels it (0.6 s cooldown) | `enemies/duskwolf.ts` |
| 2026-12-09 | Tuskboar as built (T04): HP 32, gold 2, threat 1.25, hitbox 44×28, knockback 0.4; wanders 1.5, trots 3.5 to level with Nil; a 66-tick windup (scrapes 16/32, glint 63), a 15 tiles/s charge through the mark + 4 (4–12 tiles), 26 px high (a jump clears it); pulls up 0.5 short of ledges; an 84-tick recovery; a wall dazes it 144 ticks (no contact, shake 0.45) | `enemies/tuskboar.ts` |
| 2026-12-09 | 2H at 46×17 (624 air): the hollow is 2 deep (Nil is 21 px: a 1-deep space under the logs left seal 1 unreachable) | `levels/2H.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-09 | T01 design and roster; T02 the Heartwood kit and backdrops; T03–T04 the crawlers (builder); T07 2H |
