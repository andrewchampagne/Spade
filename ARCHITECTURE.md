# SPADE v2: Architecture

How the code is built. Written in Phase 1 (2026-12-03); Phase 2 implements it and may amend any § until the `slice` tag, logging each change in `PROGRESS.md` decisions. Design intent and numbers: `DESIGN_BIBLE.md`. Data contracts: `src/schema/*.ts` (referenced here by path, never copied).

**Everyone reads §1–§4.** Then: level authors §5; the transition and table §6–§7; art §8; audio §9; debug and tests §10–§11; git §12; porters §13–§14.

---

## 1. Stack and pins

Exact pins live in `package.json` (all installed as written on 2026-12-03). Constraints:
- `three` stays below 0.188 (`postprocessing` 6.39.6); `typescript` below 6.1 (`typescript-eslint` 8.74).
- `phaser` 3.90.0 is the level **view** only: no Arcade/Matter physics, no Phaser input for gameplay.
- `@tauri-apps/cli` 2.13.0 joins in Phase 4. No Tone.js. Fonts via `@fontsource/*` (no baking).

| Layer | Tech | Folder |
|---|---|---|
| Table (main menu) | three.js + Rapier (`@dimforge/rapier3d-simd-compat`), postprocessing, v1's pixel post | `src/table/` |
| Level view | Phaser 3 (tilemaps, sprites, cameras, particles, blend modes, render textures) | `src/phaser/` |
| Gameplay sim | Pure TS at 120 Hz (the demo's controller, collide, tilemap) | `src/sim/` |
| Content | Pure TS packs + optional `*.view.ts(x)` | `src/content/` |
| UI | Preact + `@preact/signals` DOM overlay | `src/ui/` |
| Audio | Raw Web Audio: synth SFX + step sequencer | `src/audio/` |
| Glue | Flow FSM, the only module that knows every system | `src/game/` |
| Desktop | Tauri v2 (Phase 4, `src-tauri` copied from the demo) | `src-tauri/` |

---

## 2. Folder map and ownership

```
CLAUDE.md PROGRESS.md DESIGN_BIBLE.md ARCHITECTURE.md   (root: the four core files)
data/boons.csv                       the user's CSV (byte-identical to v1's; never edit)
docs/  MASTER_PLAN.md ART_SOURCES.md KICKOFFS.md phases/ reference/ art/
progress/P3-<STREAM>.md              Phase 3 only (one per stream)
assets/source/<pack>/                raw imports + LICENSE (never edited)
assets/core/  assets/<stream>/       grids, generated atlases (art:build), remapped imports
src/main.ts                          boot
src/schema/                          types only: the data contracts
src/core/                            loop, rng, events (pure); input, scaler, saveLocal (DOM)
src/sim/                             PURE: deck, run, profile+save, economy, boons, tiers, combat, tuning.ts,
                                     platformer/ (controller, collide, tilemap), level/ (size, build, roll, model, objectives, actors)
src/table/                           three + Rapier scene, pixel post, portal, faces registry, sequences registry
src/phaser/                           Phaser: LevelScene, tiles, frame, parallax, light layer, VFX, camera, assets
src/ui/                              Preact: store.ts, registry.ts, components, screens
src/audio/                           api.ts, engine, sfx, sequencer, registry.ts
src/game/                            flow FSM + glue
src/content/                         registry.ts, packs.ts, palettes.ts, core/ + one folder per stream
src/debug/                           URL flags, window.__SPADE__
tools/                               levels-check, levels-preview, art-build, art-sheet, remap, snap, sim-economy, palette-sheet
tests/unit/  tests/e2e/  tests/<stream>/
```

### 2.1 Phase 3 ownership (hard rule 5)

Each stream edits only `src/content/<stream>/`, `assets/<stream>/`, `tests/<stream>/` (lower-case: `clubs/` … `uiaudio/`) and its `progress/P3-<STREAM>.md`; **UIAUDIO also owns `src/ui/**` and `src/audio/**` except the frozen contract files**.

| Stream | CLUBS | SPADES | DIAMONDS | HEARTS | COURT | VOID | BAZAAR | UIAUDIO |
|---|---|---|---|---|---|---|---|---|
| Port | 5191 | 5192 | 5193 | 5194 | 5195 | 5196 | 5197 | 5198 |

### 2.2 Frozen after the `slice` tag
Everything outside the stream folders is the framework, frozen. In particular these **contract files** (UIAUDIO may not edit them either): `src/schema/**`, `src/ui/store.ts`, `src/ui/registry.ts`, `src/audio/api.ts`, `src/audio/registry.ts`, `src/content/registry.ts`, `src/content/packs.ts`, `src/content/palettes.ts`, `src/content/roster.ts`, `src/table/faces.ts`, `src/table/sequences.ts`, `src/phaser/vfx.ts` (the VFX registry). A stream that needs a framework change writes a request in its progress file's **Requests** list; Phase 4 applies it.

---

## 3. The loop

- `src/core/loop.ts` (the demo's `FixedLoop`): one `requestAnimationFrame` drives everything. A fixed **120 Hz** tick with an accumulator; frame time clamped to 100 ms, at most 8 ticks per frame; `render(alpha)` interpolates between the previous and current sim state. `timeScale` serves hit-stop (sim ticks are skipped, not slowed) and boss-defeat slow motion; Space-hold speeds table timers ×3.
- **Only one world simulates at a time** (`mode: 'table' | 'level'`):
  - `table`: Rapier steps in `tick`; three renders each frame; Phaser is asleep.
  - `level`: the level sim steps in `tick`; three does not render (its canvas is hidden); Phaser renders.
  - During the dive and pull-out the table runs; Phaser renders **on demand**: one frame for the level miniature or snapshot, then the first level frame for the dissolve. Both canvases are visible only for the ≈ 0.3 s dissolve.
- **Phaser does not own the clock.** After boot, `game.loop.sleep()`; each level frame calls `game.step(now, dtMs)` after the sim ticks, so `LevelScene.update()` only reads sim state. (P2-T04 verifies this on Phaser 3.90; the fallback is Phaser's own RAF reading the latest sim snapshot, logged as a decision.)
- **Input:** `src/core/input.ts` (the demo's) maps keys and mouse to actions (bindings in DESIGN_BIBLE §2.2) and is sampled once per tick into a `PlayerInput`.

---

## 4. Module contracts

### 4.1 The flow FSM (`src/game/flow.ts`)

| State | Does | Next |
|---|---|---|
| `BOOT` | Fonts, Rapier WASM, profile load, table build, Phaser boot (asleep) | → `TABLE_IDLE` |
| `TABLE_IDLE` | Deck squared; prompt "Shuffle the deck."; Dealer's eyes dim | riffle/wash → `SHUFFLING` |
| `SHUFFLING` | Riffle or wash running (the sim orders, physics animates) | squared → `SQUARED` |
| `SQUARED` | Prompt "The deck is ready."; DRAW enabled; more shuffles allowed | D → `AWAIT_FIRST_DRAW` |
| `AWAIT_FIRST_DRAW` | Fresh profile: RULES floats on top. Player drags the top card off | drawn → `REVEAL` (the run starts here) |
| `REVEAL` | Flip; holo sweep; title banner | holo → `PRISM_REEL`; else timer → `DIVE_IN` |
| `PRISM_REEL` | BAZAAR's overlay `prism-reel`; weapon swap in `RunState` | done → `DIVE_IN` |
| `DIVE_IN` | Miniature → portal dive → dissolve → camera ease, Nil drops in | → `LEVEL_PLAY` |
| `LEVEL_PLAY` | Level sim + Phaser; pause allowed | exit → `LEVEL_CLEAR`; 0 hearts → revive or `DEATH` |
| `LEVEL_CLEAR` | Tally (gold, heal), profile save | → `PULL_OUT` |
| `PULL_OUT` | Snapshot → face; portal reversed | table: → `DISCARD`; Void: → `VOID_REVEAL` or `VICTORY` |
| `DISCARD` | Flutter toss onto the pile | deck empty → `VOID_TRANSITION`; else → `AUTO_REVEAL` |
| `AUTO_REVEAL` | Next card slides off and flips itself | → `REVEAL` |
| `VOID_TRANSITION` | Table sequence `void.deal` (VOID) | → `VOID_REVEAL` |
| `VOID_REVEAL` | Flip the next Void card (`god.reveal` for the God) | → `DIVE_IN` |
| `VICTORY` / `DEATH` | "THE DEALER FALLS" / death sting, Nil shatters | timer → `SUMMARY` |
| `SUMMARY` | Run summary overlay | continue → gather → `TABLE_IDLE` |

The FSM is plain data + handlers; `flow.ts` exposes `state` as a signal for the UI. Every timing comes from `src/sim/tuning.ts` (DESIGN_BIBLE §4).

### 4.2 Sim ↔ LevelScene boundary
- **Sim side** (`src/sim/level/`, pure): `createLevelSim(level: BuiltLevel, run: RunState, reg: Registry, seed: number): LevelSim`.
  - `sim.step(input: PlayerInput)`: one tick: player controller, weapon, actors (brains → integrate → collide), projectiles, objectives, hazards.
  - `sim.state` (read-only): `player`, `actors: Actor[]`, `projectiles`, `tileState` (crumbles, gates, bridges), `objective` (`sealsLeft`, `exitOpen`, arena/wave, pursuit front), `boss` (hp, phase, bar).
  - `sim.drainEvents(): SimEvent[]` (`src/schema/actor.ts`): cues, VFX, shake (trauma), glints, hit-stop, lights. `sim.result`: `null | 'clear' | 'dead'`.
  - **Light is presentation only** (darkness never changes gameplay): the view builds the light layer from Nil's self-light, `ActorView.light`, lantern and glowbloom entities, and the `light` / `lightsOut` / `playerLight` events. Radii: lights in tiles, glow sprites in px.
  - `RunState` changes (gold, hearts, kills) are applied by the sim to the run object it was given; the flow reads them at `LEVEL_CLEAR`.
- **View side** (`src/phaser/LevelScene.ts`): builds the tilemap from `BuiltLevel`; one sprite per actor `uid` (created/destroyed by diffing `sim.state.actors`); position = lerp(prev, cur, alpha) snapped to whole pixels; clip = `actor.anim`; consumes events into VFX, `audio.play`, camera shake. **The view never writes to the sim.**
- **Brains** follow `EnemyBrain`/`BossBrain` in `src/schema/actor.ts` and `boss.ts`: they set velocity, `anim`, and call `ctx.attackBox / shoot / spawn / emit`; the framework integrates and collides. The shared boss state machine (DESIGN_BIBLE §14.2) lives in `src/sim/level/boss.ts`.
- **Determinism:** the same `seed`, level and input sequence give the same state hash (a unit test). RNG streams via `src/core/rng.ts` (`RngStreams`: `deck` (order, holo), `void` (the Void order), `level`, `actors`, `loot`, `shop`, `reel`), each derived from the run seed; mob slots roll from a per-card stream (§5.3).

### 4.3 Content registry and fallbacks
- Each pack: `src/content/<pack>/index.ts` default-exports a `ContentPack`; optional `index.view.ts` a `ViewPack` (`src/schema/pack.ts`). `core/` is the framework's own pack (Nil's weapon the Edge, the graybox kit, the test boss, the Lantern Monk until CLUBS polishes it).
- `src/content/packs.ts` (browser) discovers packs with `import.meta.glob('./*/index.ts', { eager: true })` and `'./*/index.view.ts(x)'`. Node tools and tests import packs directly and call `registry.register(pack)`.
- `src/content/registry.ts` (pure): `register(pack)`, `level(cardId)`, `enemy(id)`, `boss(id)`, `weapon(id)`, `biome(id)`, `prop(id)`, `cue(id)`, `song(id)`. **`core` registers first and its ids are defaults:** a stream pack may override a `core` id (CLUBS polishing the Monk and 4♣, UIAUDIO replacing placeholder cues and overlays), logged once. Two stream packs registering the same id is an error.
- Streams may **import and call** framework modules (`src/sim/**`, `src/core/rng.ts`, the registries); they never edit them.
- **Level lookup:** a number card → its own id (`4C`); J/Q/K → `J*`/`Q*`/`K*` with the card's suit passed in (biome = suit, boss variant = suit); Aces `A*`; Jokers `JK*` (variant from the id); `RULES`; `V-BISHOP`, `V-CULTIST`, `V-HORROR`, `GOD`.

| Missing | Fallback (built in Phase 2, so every card is playable from day one) |
|---|---|
| Level | **Graybox** (`test: true`): a carved switchback (free: the bucket's low end, `S`, the index gate, N spread seals, mob slots; card: the card's size), the rank's setup; tinted by suit |
| Enemy | **Placeholder**: a silhouette box of the id's size with a generic brain for its role (crawler patrol, flitter dive, ranged lob…). Role and size come from **`src/content/roster.ts`** (every bible id), else `props.role`, else crawler |
| Boss | **Test boss**: 2 attacks (lunge, fan) on the shared state machine, the def's HP |
| Weapon | The Edge's data and sheets under the requested id, tinted by its suit (holo swaps work before BAZAAR merges) |
| Prop / entity | **Inert marker**: a small "?" sprite; logs once |
| Biome | The graybox biome (neutral ramps) |
| Cue / song | Family fallback (`enemy.x.tell` → `enemy.ranged.tell` → `enemy.tell`), then silence |
| Face painter | Generic face: index + card name in Pixelify Sans |
| Overlay | Phase 2's plain version of it |

**Framework entities** (Phase 2, listed with their props in `FrameworkEntityId`, `src/schema/level.ts`): streams never re-implement them; they skin them through `BiomeDef.skins` (`docs/BIOME_KIT.md`). Every movement mechanic lives in the sim (bounce, updraft, crumble/dissolve for Nil and grounded actors, light-bridge, vine, rope, gust, gravity flip, push). Interactables on **F**: `pedestal`, `fortune` (rolls first, then opens its overlay with the result), `fountain` (both sips), `chest`, `tablet`; shop and reel logic is pure (`src/sim/shop.ts`). **Pip-Bearers:** any enemy placed with `bearer: true`; while it carries its seal the framework replaces its brain with a flee behaviour (ground: run away, turn at walls and ledges, cower; flyer: keep 8 tiles away, cower against walls) and draws the seal on it (skin `bearer`); its seal drops where it dies.

### 4.4 The UI store (`src/ui/store.ts`, frozen)
Preact signals; the game writes, the UI reads:
- `flow` (the FSM state), `prompt` (caption, sub, buttons), `hud` (hearts, maxHearts, gold, card, n, tier, potions, deathDefiance, weapon, boons, cooldowns, objective chip, seal arrow), `bossBar` (name, hp, max, phases) or null, `banner`, `toasts`, `floaters`, `overlay` (`{ id, data } | null`), `settings`, `paused`.
- UI → game through `actions` (`riffle`, `wash`, `gather`, `draw`, `pause`, `resume`, `abandon`, `continue`, `toggleStatus`, `openSettings`, `setSettings(partial)`, `buy(id)`, `closeOverlay()`), set by the game at boot. Components never import game modules. The game raises `showBanner`, `toast`, `floater` (they expire themselves).
- The UI root is a 640×360 CSS-px div scaled by `transform: scale(s)` with the integer scale. Native sizes (P2-T13 measured): Silkscreen 8 px and Jacquarda Bastarda 9 at 13 px sit on the pixel grid (and whole multiples); Pixelify Sans fits no size exactly (11 px, body copy only). Text passes the `#px-crisp` alpha-threshold filter (Chromium antialiases glyph edges even at whole scales). Icons: palette-indexed grids, `src/ui/icons.ts`.

### 4.5 The Phase 3 seams
| Seam | Registry (frozen) | Who registers | Ids |
|---|---|---|---|
| Overlays | `src/ui/registry.ts` ← `ViewPack.overlays` | BAZAAR: `shop.tooltip`, `fortune`, `prism-reel`. UIAUDIO: `hud`, `pause`, `settings`, `summary`, `title-card`, `rules-face`, `status`, `credits` | Game opens one with `store.overlay.value = { id, data }`; Phase 2 ships plain versions |
| Cues and songs | `src/audio/registry.ts` ← `ContentPack.cues/songs` | By domain: `enemy.<id>.*` the enemy's suit stream; `boss.<id>.*` COURT or VOID; `shop.*`, `reel.*`, `sanctum.*`, `weapon.{hammer,cards,staff}.*` BAZAAR; everything else (`table`, `player`, `weapon.edge`, `ability`, `level`, `ui`, `run`) and **every song** UIAUDIO. Any pack may also register cues prefixed with its own name (`hearts.gust`) | DESIGN_BIBLE §16.3 naming |
| Weapon behaviour | `WeaponDef.hooks` (`src/schema/items.ts`) | core: Edge; BAZAAR: Hammer, Cards, Staff | `edge`, `hammer`, `cards`, `staff` |
| Table sequences | `src/table/sequences.ts` ← `ViewPack.sequences` | VOID | `void.deal`, `god.reveal` (API: `TableSequenceApi`) |
| Card faces | `src/table/faces.ts` ← `ViewPack.faces` | COURT `J*` `Q*` `K*`; BAZAAR `A*` `JK*`; VOID `V-*` `GOD`; UIAUDIO `RULES` | Number faces are framework (indices + pips) |
| VFX | `src/phaser/vfx.ts` ← `ViewPack.vfx` | Any pack, ids prefixed with the pack (`clubs.glowbloom-light`) | Sim emits `{ kind: 'vfx', id }` |

### 4.6 SaveStore
`SaveStore` and `Profile` are in `src/schema/run.ts`. Default `MemorySaveStore` (`src/sim/save.ts`): a reload is a fresh profile, so RULES shows again (expected). `?save=local` → `LocalSaveStore` (`src/core/saveLocal.ts`). The profile is saved at `LEVEL_CLEAR` and at run end. The run itself is not persisted (no mid-run resume) until a login exists.

---

## 5. Level format

Two layouts (P2-T16.3, the user 2026-12-04; rules DESIGN_BIBLE §5): **`free`** (number cards, courts, Aces) and **`card`** (Jokers, Void, God, RULES). `LevelDef.layout` defaults from the kind (`layoutFor`, `src/sim/level/size.ts`).

### 5.1 A level module
`src/content/<pack>/levels/<id>.ts` default-exports a `LevelDef` (`src/schema/level.ts`):
```ts
import type { LevelDef } from '../../../schema/index.ts';
export default {
  id: '4C', name: 'The Ambush', shape: 'hollow',
  grid: [ /* free: any rectangle, one 'S' and one 'E'; card: exactly the card's interior */ ],
  legend: { P: 'seal', c: { id: 'mob', props: { role: 'crawler|flitter' } }, m: 'lantern-monk', u: 'urn' },
  arenas: [{ id: 'a1', rect: { x: 8, y: 17, w: 11, h: 8 }, trigger: 'seal', sealAt: { x: 14, y: 23 },
             waves: [[{ enemy: 'mob', role: 'crawler', x: 10, y: 23 }], [{ enemy: 'lantern-monk', x: 16, y: 19 }]] }],
  notes: 'Landmark: the drowned chapel. Signature: glowblooms over the pit…',
} satisfies LevelDef;
```

### 5.2 Glyphs
Terrain (fixed; `TerrainGlyph`): `.` air + backwall · `:` open sky (no backwall) · `#` solid · `=` one-way · `^` spikes (facing from the solid neighbour: below > above > left > right; none is an error) · `-` crumble/dissolve (timing per biome) · `%` breakable wall (3 hits; secrets) · `~` liquid hazard · `|` vine/rope/chain (climbable) · `*` bounce pad · `&` updraft · `+` light-bridge (off until lit) · `!` arena gate. They map onto the ported tilemap's `T` enum (`Empty, Solid, OneWay, Spike, Crumble, Breakable, Liquid, Updraft, Vine, Bounce, Gate, Door, Bridge, Frame`).
Reserved: `P` a pip seal; free only, one each, on air: `S` the start, `E` the exit (bottom-centre of the 3×4 index-gate doorway). Anything else is a **legend letter**. **Seal count** = `seal` + `nest` entities + enemies with `props.bearer`. Entities with props go in `entities` or `arenas`. Coordinates: interior tiles, x right, y down, (0,0) the grid's top-left (built = +`FRAME`). An entity's (x, y) is the **air cell** it occupies; grounded ones stand on y + 1, `ceiling: true` ones hang from y − 1, zones use it as their top-left.
**Mob slots:** the entity `mob` and `SpawnSpec.enemy: 'mob'`, with `role` (a `|`-list allowed) and `chance` (`src/schema/level.ts`; DESIGN_BIBLE §13.1).

### 5.3 The builder (`src/sim/level/build.ts`, pure)
`buildLevel(def, card, opts?: BuildOptions): BuiltLevel` →
1. **Size:** card, fixed by kind (`levelTiles`); free, the grid's rectangle.
2. **Bound:** 2 tiles of `T.Frame` (`FRAME = 2`), impassable: card, the gilt frame (rounded corners visual only); free, dark bedrock.
3. **`start` and `exit`** (3×4 rects). Card: the top-left and bottom-right corner nooks, cleared to air. Free: `start` centred on `S` (camera and drop-in only); `exit` the doorway over `E` (its 12 cells air, the 3 under it floor, else an error; nothing is carved). Spawn = the first floor at or below the start cell; Nil drops in from ≤ 3 tiles above, in card dust.
4. **Tiles:** the glyph grid → `TileMap` (`src/sim/platformer/tilemap.ts`).
5. **Entities and the roll** (`roll.ts`): legend + `entities` + waves, resolved through the registry (§4.3). Slots roll from `opts.rng` in grid reading order, then `entities`, then arenas and waves: skip if `rng.next() >= chance`; a role uniformly from the list; an enemy uniformly from `ENEMY_ROSTER` rows of the level's suit and role (none: the role's placeholder); facing ±1 unless set. The result is an ordinary `BuiltEntity` (`props.role`, `props.rolled: true`). In a run `runFlow` passes a per-card stream seeded from the run seed and the card id (`spawnRng`): a seed replays its levels, `?seed=` reproduces a roll. Without `opts.rng` the default is seeded from the card id, so tools and tests stay stable.
6. **View data:** a 47-blob mask per solid tile (8-neighbour), the backwall mask (every `.` cell), edge-decor slots, `start`, `exit`.

Phaser draws: backwall, terrain (47-blob atlas frame per mask; corners count only when both adjacent edges are solid; `art:build` lays tilesets out as 8×6 frames, index 0–46), the bound (gilt from `assets/core`, or dark rock), decor, the index gate at a free `exit`.

### 5.4 The validator (`npm run levels:check [id…]`)
Errors fail; warnings print. `test: true` levels skip bucket, shape, budget, mob share, roles and setup.
- **Parse:** equal rows (card: = the interior); only terrain glyphs, legend keys and reserved letters; ids resolve (a fallback is a **warning**).
- **Layout:** card: nooks clear. Free: one `S`, one `E` with its doorway; the size bucket; `shape` on number levels. Spikes have a solid neighbour; gates on their arena's edge.
- **Seals:** exactly N on number cards (bearers by start cell); the spread rule (`pips.ts`).
- **Setup and budget:** Hunt 3 bearers, Nest all seals nests, Crucible 3 arenas with the Elite last; slot roles introduced by the rank (DESIGN_BIBLE §6.1); ≥ half the enemies from mob slots. **Threat** (`rollThreat`, costs from `roster.ts`): seeds 1–32, the mean within ±15% of `4 + 3(r−2)`, every roll within ±35%.
- **Themes:** per suit, no shape on consecutive ranks; with all nine, ≥ 6 shapes.
- **Reachability (base kit):** the demo's `validate.ts` runs **the real controller** headless from every standing cell with input macros (walks, jumps of several holds with steering, drop-through, pogo), iterated to a fixed point (bridges open once their glowbloom is reached). From the spawn every seal, then the exit, must be reachable, and every reachable cell must still reach the exit. Gates open, crumbles solid, gusts calm, ropes as vines, pursuit ignored: levels leaning on these record a manual playthrough.

### 5.5 Preview (`npm run levels:preview <id> [--seed n] [--reach]`)
Writes `artifacts/levels/<id>.png` (16 px per tile, flat biome colours): markers, `S`, `E`, seals, nooks, arenas, rolled mobs ringed; ×2 for ranks ≤ 4. `--seed n` rolls as run seed n (default: the card's own roll); `--reach` dots the base kit's reach. **Open it and look** (hard rule 4) against DESIGN_BIBLE §5.3.

---

## 6. The transition contract (table ↔ level)

1. **Miniature.** At `REVEAL`, the flow builds the level and asks `LevelScene.renderMiniature(126, 176)`: Phaser renders the whole level once (no actors except static props and seals) to a render texture, downsampled nearest to fit the 126×176 face (landscape cards: 176×126, rotated; a free level fits inside, its bound dark rock). The canvas goes onto the active card's face texture. The discard pile reuses it.
2. **Dive.** v1's screen-space portal (`portal.ts`, `diveEndPose`) with the demo's `DiveDirector`: 1.05 s cubic, FOV 40°→20°; the face's level window fills the view so its last frame matches the level's first.
3. **Handover.** Phaser renders the first level frame with the camera at "whole level" zoom; a **4×4 Bayer dissolve** (threshold 0→1 over ≈ 0.3 s) reveals the Phaser canvas over the three canvas; then three stops rendering.
4. **Camera ease.** From "whole level" to zoom 1 on the spawn (≈ 0.6 s, ease-out) while Nil drops in. Non-integer zoom is allowed **only** during this ease (a transition effect); gameplay is always zoom 1.
5. **Pull-out.** At `LEVEL_CLEAR` Phaser renders a snapshot (miniature with seals broken) onto the face; three resumes; the portal plays reversed (0.95 s); the discard toss follows.
Timings: DESIGN_BIBLE §4.2 and `DEMO_FACTS.md` (Transition).

---

## 7. Rendering

### 7.1 One grid
Every canvas is 640×360 internally. `src/core/scaler.ts` sizes `#stage` to 640·s × 360·s with the largest whole `s` (below 640×360 it shrinks to fit). Canvases stretch with `image-rendering: pixelated`; the page background is ink `#0d0a10`. Stack inside `#stage`: three canvas (table) → Phaser canvas (level) → `#ui` (Preact).

### 7.2 Phaser config
`type: WEBGL, width: 640, height: 360, pixelArt: true, roundPixels: true, antialias: false, scale.mode: NONE` (we scale), `backgroundColor: '#0d0a10'`, no physics, `banner: false`, `disableContextMenu: true`. One `LevelScene` reused per level (`scene.restart(data)`).

### 7.3 Level layers (depth order)

| Depth | Layer | Notes |
|---|---|---|
| 0–20 | Far, mid, near backdrops | `TileSprite`s or images, scroll 0.1–0.6, fogged toward the biome fog |
| 30 | Backwall | Behind every `.` air cell |
| 40 | Terrain + bound | 47-blob tiles; the gilt frame (card) or dark rock (free) |
| 50 | Props (back), seals, urns | |
| 60 | Actors and Nil | |
| 70 | Projectiles | |
| 80 | Front decor | Grass tufts, drips |
| 90 | **Light layer** | A `RenderTexture` filled with the biome darkness, light pools stamped as dithered discs; blend MULTIPLY |
| 100 | Glows | Additive sprites for emissives |
| 110 | VFX and particles | Phaser particle emitters; VFX may rotate and scale |
| 120 | Foreground silhouettes | Scroll ≈ 1.3, never over enemies, hazards or pickups |

Camera: a free level clamps to its bound (≤ 1 tile shows), a card level shows up to 3 tiles past its frame onto dark felt; a level smaller than the view centres (free: over the far backdrop).

### 7.4 The table's pixel post (ported from v1)
`src/table/render/frame.ts` (re-gridded to a fixed 640×360), `pixelRenderer.ts` (nearest-neighbour only; drop "sharp bilinear"), `tablePost.ts` (ordered Bayer dither + soft quantize toward the `TABLE` palette, on sRGB-encoded colour). Pixel flames, motes and stars from v1's `tableSprites.ts`.

---

## 8. Art pipeline (small: about 800 lines of tools in total)

1. **Hand-authored sprites** as palette-indexed text grids (`GridSheet`, `src/schema/art.ts`; generator input in `assets/<pack>/kit.ts` as a `BiomeArtSpec`, see `docs/BIOME_KIT.md`): `assets/<pack>/grids/<sheet>.grid.ts` exports a `GridSheet` (rows of base-36 palette indices, index 0 transparent). `npm run art:build` compiles every grid into `assets/<pack>/atlas/<sheet>.png` + a Phaser atlas JSON, plus **47-blob tilesets** painted from a biome's ramps and **parallax backdrops** from silhouette generators (stalactite curtains, cloud banks, tree lines, ridges). Deterministic (seeded).
2. **Loading:** `src/phaser/assets.ts` finds every `assets/*/atlas/*.json` with `import.meta.glob(…, { query: '?url' })`; no per-pack registration. Sheet keys = file names, globally unique (prefix with the pack: `clubs-glowmite`).
3. **Imports (the user's sample packs in `assets/source/`, inventory in `docs/ART_SOURCES.md`).** `npm run remap -- <src.png> <palette> <out.png> [--map map.json]` maps each source colour to the nearest colour of the target ramps (OKLab), or by an explicit map, then an edit pass by hand (silhouette, accessories); art at the wrong size is redrawn at ours using the pack as reference. Nothing ships unaltered; every output gets a provenance row in `docs/ART_SOURCES.md`.
4. **Review.** `npm run art:sheet <sheet>` writes `artifacts/sheets/<sheet>.png` at ×4 with frame labels, on mid-grey and on the biome backwall colour. Open it and judge it against the `spade-pixel-art` checklist.
5. **Palettes:** `src/content/palettes.ts`; `npm run palette:sheet` writes `docs/art/palettes.png`.
6. **Generated in code at runtime:** light pools, particles, glow halos.

---

## 9. Audio engine

- `src/audio/api.ts` (frozen): `audio.play(cueId, { x?, y?, gain? })`, `audio.music(songId)`, `audio.layer('combat', on)`, `audio.duck(db, seconds)`, `audio.setVolumes({ master, music, sfx })`, `audio.unlock()` (first user gesture).
- `engine.ts`: one `AudioContext`; buses master → music, sfx, ui; ducking by gain ramps.
- `sfx.ts`: plays a `CueDef` (`src/schema/pack.ts`): layered oscillators/noise with envelopes and sweeps; ports the demo's card cues. A file in `assets/<pack>/audio/<cueId>.ogg` overrides a cue of the same id.
- `sequencer.ts`: plays a `SongDef`: a 100 ms look-ahead scheduler; voices pulse (duty), triangle, saw, noise drums, pluck (Karplus–Strong), pad; per-voice echo (delay + feedback). The combat layer is a second pattern set faded with gain (DESIGN_BIBLE §16.2).
- `registry.ts` (frozen): cues and songs by id with family fallback (§4.3).

---

## 10. Debug

URL flags (`src/debug/flags.ts`), any combination:

| Flag | Effect |
|---|---|
| `?card=7H` | Skip the table; play that card (any id incl. `J*` variants as `JH`, `AS`, `JK1`, `RULES`, `V-BISHOP`, `GOD`) |
| `?seed=N` | Run seed |
| `?skipShuffle` | Table starts squared, auto-draw |
| `?fresh` | Force a fresh profile (RULES) |
| `?boons=iris,fujin` | Grant boons |
| `?weapon=hammer` | Start weapon |
| `?hair` | Nil's hair, not hood |
| `?hearts=`, `?gold=`, `?tier=1..3` | Set values (`?tier=2` starts the run at n = 18, `3` at n = 36) |
| `?void=bishop` | Jump into a Void boss; `?god` jumps to the God (Nil invincible) |
| `?hitboxes` | Draw hitboxes and hurtboxes |
| `?overview` | Level camera shows the whole level |
| `?save=local` | localStorage SaveStore |
| `?debug` | Enables `window.__SPADE__` outside dev |

`window.__SPADE__` (dev or `?debug`): `state()`, `clearLevel()`, `giveBoon(id)`, `setWeapon(id)`, `teleport(x, y)`, `god(on)`, `gold(n)`, `hearts(n)`, `rage(v)`, `killAll()`, `goto(cardId)`, `seed()`. Playwright drives the e2e runs through it.

---

## 11. Testing

| Kind | Tool | What |
|---|---|---|
| Unit | Vitest (Node), `tests/unit/`, `tests/<stream>/` | Pure code only: deck (port the demo's), rng, controller, determinism hash, level build and validate, boons, economy, tiers, brains (glint + ≥ 54-tick windups) through `tests/helpers/actor.ts` (a fake `ActorContext` + state hash, P2-T07) |
| E2E | Playwright (`channel: 'msedge'`, SwiftShader), `tests/e2e/` | Smoke: boot → shuffle → draw → dive → `clearLevel()` → discard. Phase 4: the full run |
| Snaps | `npm run snap -- "<url>" <out.png>` | Screenshot a running page (e.g. `?card=4C&overview`). **Look at it** |

Every session sets `SPADE_PORT` to its own port so `reuseExistingServer` never attaches to another session's server.

---

## 12. Git, branches, ports

- **Branches (the user: "use branches"):** `main` only receives merges. Phase 1 works on `p1/plan`, Phase 2 on `p2/slice`, Phase 4 on `p4/integrate`, each merged into `main` with `git merge --no-ff` at its gate. Phase 3 streams work on `p3/<stream>` in their own worktrees. **Never push.**
- **The `slice` tag:** set on `main` after Phase 2's gate merge. Phase 3 branches start from it.
- **Worktrees** (the desktop app can create them per session; by hand):
  `git worktree add ../Spade_v2-<stream> -b p3/<stream> slice`, then `npm ci` in it, then run on its port (`npm run dev -- --port 519x --strictPort` or the `.claude/launch.json` entry).
- **Ports:** main 5190; streams 5191–5198 (§2.1).
- **Phase 4 merge order:** UIAUDIO → BAZAAR → CLUBS → SPADES → DIAMONDS → HEARTS → COURT → VOID, the gate (typecheck, lint, test, levels:check, smoke) after each.
- Commit after every task; messages start with the task id (`P2-T05: …`).

---

## 13. Porting map

Port, don't rewrite. Read-only sources: the demo `C:\dev\Spade` (builds; has `node_modules`) and v1 `D:\ProductionLevelProducts\Spade\src` (gotcha 9).

**From the demo** (nearly as-is):

| Target | Source | Changes |
|---|---|---|
| `src/core/loop.ts`, `rng.ts`, `events.ts`, `input.ts` | `src/core/*` | Add v1's `peekRemix`, `previewRiffleCut` to rng (v1 `engine/rng.ts`); bindings per DESIGN_BIBLE §2.2 |
| `src/sim/deck/deck.ts`, `src/sim/cards.ts` | `src/sim/deck/deck.ts`, `card.ts` | Ids `JK1`/`JK2`/`JKL<n>` (was `JOKER_*`); types from `src/schema/cards.ts`; Void ids; the Void order on the `void` stream |
| `src/sim/platformer/controller.ts`, `collide.ts`, `tilemap.ts` | `src/sim/platformer/*` | **Feel constants and core logic unchanged** (constants move to `tuning.ts` as is); extended with vine/rope attachment, external forces (gust, push), gravity sign; `MoveMods` from boons |
| `src/sim/level/build.ts`, `validate.ts`, `pips.ts` | `src/levels/build.ts`, `validate.ts` (macro reachability on the real controller), `pipLayout.ts` | v2 format (§5) and sizes; the demo's `src/levels/cards/*.lvl` (♣ 2–10) are layout references only |
| `src/table/TableScene.ts` | `src/scenes/table/TableScene.ts` | Drop prop clicks; emit the same events (`riffleDone`, `gathered`, `drawn`, `revealed`, `discarded`) |
| `src/table/props.ts` | `props.ts` | **Remove the Altar and Wardrobe**; keep felt, candles, window, Dealer, motes |
| `src/table/cards/geometry.ts`, `backArt.ts`, `pips.ts` | `cards/*` (incl. `BEND_GLSL`) | Back art at 126×176 pixel resolution |
| `src/table/cards/deckMesh.ts` | **v1's** `scenes/table/cards/deckMesh.ts` | v1's adds `createFaceMaterial`, `ActiveCardMesh`, `FacePatch` that the portal needs |
| `src/table/physics/cardPhysics.ts` | demo `physics/cardPhysics.ts` | Add v1's sleeping/frozen allocation skip |
| `src/table/shuffle/spill.ts` | **v1's** | v1's has the jitter fix |
| `src/transition/director.ts` → `src/table/director.ts` | `src/transition/director.ts` | None |
| `src/audio/sfx.ts` | `src/audio/sfx.ts` | Becomes the card-cue part of the synth |
| `src/ui/TablePrompt.tsx`, `store.ts`, `app.css`, `theme.css` | `src/ui/*` | Pixel fonts; store grows per §4.4 |
| `tests/unit/deck.test.ts`, `cardPhysics.test.ts`, `rng.test.ts` | `tests/unit/*` | Id renames |
| Glue in `src/game/` | `src/game/Game.ts` (the flow parts) | Split into flow handlers (§4.1) |
| `src-tauri/` (Phase 4) | `src-tauri/` | Build offline from its `Cargo.lock` (`CARGO_NET_OFFLINE=true`) |

**From v1** (the pixel table):

| Target | Source | Changes |
|---|---|---|
| `src/table/render/frame.ts` | `render/frame.ts` | Hardcoded `GRID = { H: 270, W_MIN: 480, W_MAX: 640 }` → fixed 640×360 |
| `src/table/render/pixelRenderer.ts` | `render/pixelRenderer.ts` | Drop sharp-bilinear; integer nearest only, ink letterbox |
| `src/table/render/tablePost.ts` | `render/tablePost.ts` | Palette from `src/content/palettes.ts` `TABLE` |
| `src/table/portal.ts` | `scenes/transition/portal.ts` | `diveEndPose`; needs v1's deckMesh |
| `src/table/art/*` | `art/tableSprites.ts`, `art/image.ts` (`PixelImage`), `rgba` + `toOklab` from `art/color.ts`, `UI`/`TABLE` from `art/palette.ts` | Palettes come from `palettes.ts` instead |
| Face size | `art/cardFace.ts`: only `FACE_W`/`FACE_H` = 126×176 | v2 paints its own simpler pixel faces |

---

## 14. Gotchas (carried from v1 and the demo)

1. three r187 has no `PCFSoftShadowMap`: use `PCFShadowMap`.
2. The table grade works on **sRGB-encoded** colour.
3. `EffectComposer.setSize` resizes the canvas: size the buffers by hand at 640×360.
4. Rapier: the squared deck is a **frozen** stack (54 thin dynamic boxes sink); the wash uses a **light** palm disc; switch a body to dynamic **then** restore its velocity; **the RNG owns card order**, physics only animates it.
5. Playwright `page.evaluate` on tsx code needs `window.__name = (f) => f`.
6. UI buttons are non-focusable divs, so Space stays the game's.
7. Port 5173 may be the user's demo server and 5180 v1's: never stop them.
8. In Bash, never put Markdown backticks inside double quotes; write long scripts to a file (multi-file heredocs also fail in this Git Bash: use the Write tool).
9. v1 holds ~8 copies of `src/` under `.claude/worktrees/`: exclude them when grepping v1.
10. npm 11 skips esbuild's postinstall (harmless: Vite 8 uses oxc; `tsx` still runs).
11. Hit-stop skips sim ticks; never scale `dt` inside the controller (it assumes a fixed tick).
12. Phaser: keep `pixelArt` + `roundPixels`; never set camera zoom ≠ 1 during play; one `LevelScene` restarted per level (don't leak scenes); destroy textures made for miniatures.
