# Biome kit format (for CLUBS, SPADES, DIAMONDS, HEARTS, and VOID's Void kit)

How a stream turns its biome from DESIGN_BIBLE §12 into registered content, without touching the framework. Written in P1-T10 from the cold reads. Types: `src/schema/pack.ts` (`BiomeDef`, `SkinSlot`), `src/schema/art.ts` (`BiomeArtSpec`, `GridSheet`), `src/schema/actor.ts`. Numbers here are starting values (the code owns them once written).

## 1. Files in your pack

| File | Holds |
|---|---|
| `src/content/<pack>/index.ts` | `ContentPack`: your `BiomeDef`s, enemies, hazard actors, props, levels, cues |
| `src/content/<pack>/biome.ts` | The `BiomeDef` (id `C`/`S`/`D`/`H`) and the sanctum skin (`sanctum-C` …) |
| `src/content/<pack>/enemies/<id>.ts` | One enemy or hazard actor: `EnemyDef` (brain + view) |
| `src/content/<pack>/levels/<card>.ts` | One `LevelDef` per card |
| `assets/<pack>/kit.ts` | `BiomeArtSpec`: tileset and backdrop generator input (read by `art:build`) |
| `assets/<pack>/grids/<sheet>.grid.ts` | Hand-drawn sheets (`GridSheet`) |
| `assets/<pack>/atlas/` | `art:build` output (don't edit by hand) |

## 2. The `BiomeDef`
- **Colours:** copy your ramps, `fog` and light colours from `src/content/palettes.ts` (the source of truth). `light.darkness` from DESIGN_BIBLE §12; `light.ambient` defaults to the darkest colour of your first ramp.
- **Tileset and backdrops:** sheet keys built from `kit.ts` (`<pack>-tiles`, `<pack>-far`, `<pack>-mid`, `<pack>-near`, `<pack>-fg`); scroll factors 0.1 / 0.3 / 0.6 / 1.3 (foreground). For a banded sky (♥ sunset, ♠ overcast) use the `gradient` backdrop kind as the farthest layer.
- **Particles:** any framework presets: `spores`, `drips`, `feathers`, `motes`, `petals`, `embers`, `snow`, `ash`, `void-motes`.
- **Crumble timing** for `-`: ♠ dissolving clouds `{ delay: 96, gone: 360 }` (0.8 s, 3 s); ♣ ♦ ♥ crumbling ledges `{ delay: 60, gone: 360 }` (0.5 s, 3 s). `-` is solid from every side while present; it triggers for Nil and grounded actors.
- **Songs:** `'<suit-name>.explore'` and `'<suit-name>.combat'` (`clubs.explore` …), which UIAUDIO registers; they fall back to silence until merged.
- **Skins** (`SkinSlot` → your sheet key): draw the framework pieces in your biome. Required: `oneway`, `spikes`, `crumble`, `seal`, `nest`, `bearer`, `threat`, `exit` (the **index gate**: your card's corner index, rank over suit, carved as a 3×4-tile standing doorway, lit when the last seal breaks), `decorTop`, `decorBottom`, `decorSide`, plus each mechanic of yours (`bounce`, `updraft`, `vine`, `rope`, `gust`, `glowbloom`, `lantern`, `liquid`, `bridge`). Unskinned slots use the core look tinted by your ramps.

## 3. Decor and life
- **Edge decor** (`decorTop/Bottom/Side`): 16×16 frames the builder scatters on exposed edges (moss lips, snow caps, roots, icicles, cloud fluff). 4–8 variants per side, seeded.
- **Prop clusters:** `PropDef`s (`back`, `actor` or `front` layer) placed by levels. At least 6 types: the ones the bible names plus your own. Don't name a prop after a framework entity (♥'s bird nests are `eyrie`, not `nest`).
- **Background life:** animated props on the `back` layer (swaying banners, drifting clouds, a distant lantern), at most 3 animating per screen.

## 4. Hazard actors and zones
- Hazard actors (`stalactite` ♣, `bell` ♠, `pendulum` ♦, `rockfall` ♥) are `EnemyDef`s with role `hazard`, threat 0, written by your stream (they are in `src/content/roster.ts`). A hit from one is an ordinary enemy hit (knockback, i-frames), not a hazard respawn.
- **Ceiling-mounted** (`ceiling: true` in the placement): hangs from the solid tile above its cell. Stalactite: shakes 0.4 s when Nil passes beneath (≤ 10 tiles), falls at max fall speed, 1 heart, pogo-able, regrows after 4 s. Rockfall: every 3 s while Nil is within 8 tiles horizontally, a 0.6 s dust tell, then 2–3 rocks (6×6 px) fall; 1 heart; pogo-able.
- **Pendulum:** period 2.4 s, amplitude 70°, 1 heart, the blade glints at each end of its swing. **Bell:** never dies (`onHit` returns 0), `pogo: true`, rings on every hit.
- **Gust zones** (`gust`, a zone entity): `{ w, h, dir: ±1, period: 480, phase: 0 }` → every 4 s a 0.8 s streak telegraph, then a 1.5 s push (12 tiles/s², max 6 tiles/s). Brains read it with `ctx.windAt(x, y)`.
- **Pushes without damage** (wind blasts, shield shoves): `ctx.push(vx, vy, ticks)`. "Pushes N tiles" = vx of N ÷ (ticks ÷ 120), over 30–60 ticks.
- **Burning rope bridges (♥):** every ♥ `=` is a rope bridge (the `oneway` skin). An Ember Wyvern fireball has `ignite: 240`: the bridge span it hits burns for 2 s (it hurts like spikes, with the hazard respawn) and then restores.
- **Lingering trails** (the Thunder Roc's static, J♥'s fire): `ctx.setTile(x, y, '^', ticks)` with your skin, so they are visible from the moment they exist.
- `levels:check` treats gusts as calm, crumbles as solid and ignores pushes and pursuit: a level that leans on them records a manual playthrough in your progress file.

## 5. Enemy defaults (when a bible row is silent)
- Every **attack** has a ≥ 54-tick windup with a `glint` event and an audio tell. Contact-only movement (a crawler patrolling) needs no windup; a hop or a lunge that can hurt is an attack.
- Cooldown between attacks 2.5 s; flyers hover 3–5 tiles above the ground; dives and lunges aim at Nil's position at the end of the tell; projectiles 6×6 px unless the row gives a size; summons and spawned hazards cap at 3 alive.
- Missing per-row numbers are yours to choose, inside these defaults: log each in your progress file. Known gaps filled here: Cragling hops after a 0.45 s crouch glint and stops at ledge ends; Harpy dives ×1.3 faster with a gust; Thunder Roc's swoop arcs 12 tiles; Storm Roc's feather volley is 5 feathers.
- **Elites** are `EnemyDef`s (role `elite`, placed in the last Crucible wave), not `BossDef`s: no boss bar, cues `enemy.<id>.*`, up to 16 colours. Use the `boss-design` skill for their move design: 3–4 moves, ~1 s idles, the signature move every third cycle.

## 6. Pursuit threat (rank 7) and Pip-Bearers
- The front starts 8 tiles behind Nil (below for ♣ ♦, above for ♠ ♥) after the 2 s grace and moves at 0.9 tiles/s. It **never covers an unbroken seal**: it stops 4 tiles short of the nearest one until that seal breaks. When the last seal breaks it recedes back the way it came over 2 s. Draw it with the `threat` skin (a tiling front, 640 px wide, plus a lip).
- Pip-Bearers are your own enemies placed with `bearer: true` (a fixed id, or a `mob` slot with chance 1); the framework runs their flee behaviour and draws the seal with your `bearer` skin. Pick enemies whose silhouettes read while running.

## 7. The Ace sanctum skin
Register a `BiomeDef` with id `sanctum-<S>` (your tileset, a calmer backdrop set, warmer light, darkness ≤ half your biome's) and a prop `fountain-basin-<S>`, a 48×32 px basin shaped like your Ace pip. BAZAAR's `A*` layout picks both by id, falling back to your suit biome and a generic basin.

## 8. Levels: shape, bound and mob slots (P2-T16.3, the user 2026-12-04)
- **Free-form.** Your number levels (and the courts and sanctum skinned with your kit) are any rectangle you carve, not a card (DESIGN_BIBLE §5, the `card-level-authoring` skill). The framework wraps them in a 2-tile bound drawn as your biome's deep bedrock; there is nothing to skin for it. Sizes come in rank buckets (2–4, 5–7, 8–10).
- **Themes.** Invent nine: each a `shape` archetype (≥ 6 different across 2–10, never the same on consecutive ranks), a landmark and one signature feature from this kit (a mechanic, hazard or interactable used freshly). Reuse tiles, props and room chunks across them.
- **Mob slots.** Place most enemies as `mob` slots, not fixed ids: `{ id: 'mob', props: { role: 'crawler|flitter', chance: 0.6 } }` in `legend` or `entities`, or `{ enemy: 'mob', role: 'ranged', x, y }` in a wave. At build the run's seeded stream rolls each slot: `chance` decides whether it appears, then a role from the list, then the enemy of that role from **your suit's** rows of `src/content/roster.ts` (one per role, so variety comes from role lists and optional slots). Other props (`facing`, `patrol`, `ceiling`, `bearer`) pass through to the enemy, so write brains that read them whatever rolls there. ≥ half a number level's enemies come from slots; keep fixed ids for set pieces (the Monk on its perch, the Elite, a Warden at a gate). Roles must be introduced by the rank (DESIGN_BIBLE §6.1). A new enemy variant needs a roster row: a **Request** (the roster is frozen).
- **Budget.** `levels:check` rolls seeds 1–32: the mean threat within ±15% of `4 + 3(r−2)`, every roll within ±35%. Preview a few rolls with `npm run levels:preview <id> --seed n`, and play one with `?card=<id>&seed=n`.
