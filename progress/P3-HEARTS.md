# P3-HEARTS: progress

The stream's living status (brief: `docs/phases/PHASE_3_HEARTS.md`; **the user's 2026-12-09 direction below replaces its Ember Peaks look and flyer roster**). **Start every session at the Handoff block.** Branch `p3/hearts` (session 1 from `main` 54875e6, in the worktree `.claude/worktrees/hearts-cards-stages-design-a93f58`); dev port **5194**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Session 1 (2026-12-09) delivered the user's ask: "design the stages, backgrounds, and enemies for the hearts cards, but only worry about stages 2-4 for now. i just want to use those to test the enemies ..." Done: T01 design; T02 the Heartwood kit + four tree planes; T03 Duskwolf, T04 Tuskboar (builder, 301302b); T05 Hornowl, T06 Cinderback (builder, 299a7e4); T07 2♥, T08 3♥, T09 4♥. Checks green. |
| **Last completed** | T08 + T09: 3♥ "The Root Stair" (48×22 terraces) and 4♥ "The Hart's Glade" (40×22, one screen, the 2-wave lock), previewed at 3 seeds and snapped in game; T02's backdrop atlases recommitted (Decisions). |
| **Next task** | The user playtests 2♥–4♥ (`?card=2H`, `3H`, `4H` with `&seed=n&skipShuffle`, port 5194): tune the beasts and levels from their notes (numbers in Decisions). Only on their OK go past rank 4 (brief §6 order): the theme table for 5–10, then T10 the Bellows Toad (sentinel) and T11 5♥. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run art:build` (the backdrops rebuild byte for byte); dev on **5194**: `?card=4H&seed=1&skipShuffle`, then `__SPADE__.breakSeal(2)` locks the glade. Backdrop composites: `artifacts/scratch/preview-hearts.ts` (gitignored; args out ox oy floorTop scale rows). |
| **Gotchas** | ONE subagent at a time, effort **xhigh**, each wraps at ~50% context; light playtesting (the user plays). Builders commit with a pathspec, never `-a`. Never import another stream's files (copy). Never stop 5173/5180/5187–5193/5195–5198; never push. Small levels: the camera follows Nil up to 1 tile past the bound, so keep ♥ levels 22 rows (the top bound stays off screen; the floor at row 16 sits at screen 248–272, where the backdrops' feet are). Props (`PropDef`) and particles other than `spores` are not drawn by the view yet (CLUBS Request #10). |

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
| 3 | **The Root Stair** | `terraces` | The Ascent; flitter (Hornowl) | The Elder Stump crowning the top tier | **Wide flat root tiers** stepping up 3 at a time (each a fight floor), owls gliding over them; from the crown, one long drop to the gate (two planks lead back up) | Built (T08): 48×22, 619 air; 3 seals; 4 crawler + 2 flitter slots (threat 7.6) |
| 4 | **The Hart's Glade** | `hollow` | The Ambush (the Hart Stone's seal locks the glade, 2 waves); ranged (Cinderback) | The Hart Stone at the glade's heart, under the sun | **The glade as one arena** between two titans' roots: the gate in the East Titan's root arch slams over the index gate; boughs (`=`) with vines on both roots are the perches | Built (T09): 40×22 (one screen), 565 air; 4 seals; 2 slots + waves of 2 and 3 (threat 9.9) |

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
- [x] T05 Hornowl (flitter, 3)
- [x] T06 Cinderback (ranged, 4)
- [ ] Later: Bellows Toad, Ironhorn Ram, Ember Bear, the Elder Hart

**Levels** (each: `levels:check` green, previews at 3 seeds, an in-game snap; the user plays them)
- [x] Theme table (2–4 above)
- [x] T07 2H "The Wolf Run"
- [x] T08 3H "The Root Stair"
- [x] T09 4H "The Hart's Glade"
- [ ] Later: 5H–10H, the Ace sanctum skin, the gate (brief §7)

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | `src/content/roster.ts`: the ♥ rows become the Heartwood beasts (`duskwolf`, `tuskboar`, `hornowl`, `cinderback`, `bellows-toad`, `ironhorn-ram`, `ember-bear`, `elder-hart`); `tests/unit/audio.test.ts` names the new ranged and flitter ids | The user's ask (beasts, not flyers) | High | Applied (T01, the user's ask) |
| 2 | `hearts-cinder` (the Cinderback's glob): an entry in `SHOT_ATLAS` (`src/phaser/actorView.ts`) and an ember trail in `SHOT_TRAILS` (`src/phaser/enemyVfx.ts`); today each glob draws as the generic 6×6 amber shot with no trail (its landing burst, `proj.hearts-cinder`, is ours and works) | The spit should read as embers | Medium | Open |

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
| 2026-12-09 | Hornowl as built (T05): HP 20, gold 2, threat 1.5, hitbox 22×22, no body contact (only the talons in the dive), knockback 0.4, pogo; sees 12, notice 0.4 s; glides with its feet 4.5 tiles over Nil's floor, 3 to the side, ≤ 4.5 tiles/s; swoops with Nil 1.5–7.5 to the side and ≥ 2.5 below: a 60-tick flare (glint 57) and a ground shadow → a dive at 14 tiles/s through the mark (talons 0.75 over the floor) → a 1.2 s climb (the punish); cooldown 1.4 s; a hit in the flare spoils it | `enemies/hornowl.ts` |
| 2026-12-09 | Cinderback as built (T06): HP 22, gold 2, threat 2, hitbox 44×16, contact 1, knockback 0.5, pogo; sees 12, notice 0.3 s; keeps 5–9 tiles at 6 tiles/s, darts at 13 when Nil is within 3 (0.3 s, then a 1.2 s rest), never off a ledge; spits at 2.5–10 tiles: a 66-tick rear-up (glint 63) → 3 arcing globs (1 heart, light) at the mark and 2 short and long; 0.6 s recovery, cooldown 1.8 s | `enemies/cinderback.ts` |
| 2026-12-09 | 3H at 48×22: tier 1 is 16 wide so Nil lands with its beast 12 tiles off, past its 9-tile sight (at 44 wide a Duskwolf pounced on the drop-in); the stair sits 2 rows up so the air stays ≤ 650 and the floor at screen ≈ 260 | `levels/3H.ts` |
| 2026-12-09 | 4H at 40×22, exactly one screen: the arena is every column west of the root arch, so the lock holds on the level's bounds (no full-height wall hides the trees); the arch's gate stops a walk-out through the index gate when the lock seal breaks last | `levels/4H.ts` |
| 2026-12-09 | T02's committed backdrop atlases were painted before the 24-px shift; `art:build` rebuilds them from the committed painter byte for byte, recommitted with T08/T09 | `assets/hearts/atlas/` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-09 | T01 design and roster; T02 the Heartwood kit and backdrops; T03–T06 the four beasts (builders, one at a time); T07–T09 2♥–4♥, each previewed at 3 seeds and snapped in game |
