# Demo source facts (read-only extraction from `C:\dev\Spade`)

> **v2 note (2026-12-03):** this file was copied unchanged from v1. Read its references to v1 docs as history. In v2 the porting map is `ARCHITECTURE.md` §13, and this file stays as a reference; there is no "P1-T11" step. The demo's grid and art notes describe the demo's smooth vector look, not v2's 640×360 pixel grid.

Extracted 2026-12-02 in P1-T01 by a read-only skim of the demo's source (202 tracked files, 5 commits M0–M5). Used to write `ARCHITECTURE.md` §8 (porting map) and the schemas. **Verify against the source before porting a value**; the demo is authoritative for what was built, `DESIGN_BIBLE.md` for what will be built. Delete this file in P1-T11 only if `ARCHITECTURE.md` §8 has absorbed everything still needed (otherwise keep it as a reference).

## 1. package.json (`spade` 0.1.0, `"type": "module"`)

Scripts: `dev` vite · `build` `tsc --noEmit -p tsconfig.json && vite build` · `preview` · `typecheck` `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json` · `lint` `eslint src tests tools --no-error-on-unmatched-pattern` · `test` `vitest run` · `test:watch` · `e2e` `playwright test` · `levels:check` `tsx tools/validate-levels.ts` · `level:run` `tsx tools/run-level.ts` · `levels:preview` `tsx tools/preview-levels.ts` · `sim:economy` `tsx tools/sim-economy.ts` (**file missing**) · `tauri`, `tauri:dev`, `tauri:build`. No script for `tools/snap.ts`.

| dependencies | version | devDependencies | version |
|---|---|---|---|
| @dimforge/rapier3d-simd-compat | 0.21.0 | @playwright/test | 1.65.2 |
| @fontsource/cinzel, cinzel-decorative, cormorant-garamond | 5.3.0 (superseded by pixel fonts) | @tauri-apps/cli | 2.13.0 |
| @preact/signals | 2.11.4 | @types/node | 24.19.4 |
| @tauri-apps/api | ^2.13.0 (unused) | @types/pngjs | 6.0.5 |
| postprocessing | 6.39.6 | @types/three | 0.187.0 |
| preact | 11.2.0 | eslint | 10.16.0 |
| simplex-noise | 4.0.3 | lil-gui | 0.21.0 (unused) |
| three | 0.187.0 | pngjs | 7.0.0 |
| tone | 15.1.22 (unused) | stats-gl | 4.2.3 (unused) |
| | | tsx | 4.23.15 |
| | | typescript | 6.0.3 |
| | | typescript-eslint | 8.74.0 |
| | | vite | 8.4.1 |
| | | vitest | 5.1.2 |

## 2. Configs

- **vite.config.ts:** `clearScreen:false`; `server {port:5173, strictPort:true, host:'127.0.0.1'}`; `preview {port:4173, strictPort}`; `envPrefix ['VITE_','TAURI_ENV_']`; `oxc:{jsx:{runtime:'automatic', importSource:'preact'}}`; `worker.format 'es'`; `build {target:'es2023', sourcemap:true, chunkSizeWarningLimit:8192}`.
- **tsconfig.json:** ES2023, ESNext modules, lib `[ES2023, DOM, DOM.Iterable, WebWorker.ImportScripts]`, types `[vite/client]`, `moduleResolution: bundler`, `allowImportingTsExtensions`, `verbatimModuleSyntax`, `moduleDetection: force`, `noEmit`, `jsx: react-jsx` + `jsxImportSource: preact`, `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedSideEffectImports`, `noImplicitOverride`, `useDefineForClassFields`, `skipLibCheck`; include `["src"]`. (`noUncheckedIndexedAccess` not set.)
- **tsconfig.node.json:** same core; lib `[ES2023, DOM]`, types `[node, vite/client]`; includes `tools`, `tests` and the four config files.
- **vitest.config.ts:** include `tests/unit/**/*.test.ts`, environment `node`, `testTimeout 30000`.
- **playwright.config.ts:** `testDir tests/e2e`, `outputDir artifacts/playwright`, timeout 150 000, expect 15 000, `workers 1`, reporter `list`; `devices['Desktop Chrome']` + `channel:'msedge'`, baseURL `http://127.0.0.1:5173`, viewport 1280×720; args `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`; `webServer {command:'npm run dev', url, reuseExistingServer:true, timeout:60_000}`.
- **eslint.config.js:** ignores `dist node_modules src-tauri artifacts`. All TS: `no-debugger`, `no-dupe-keys`, `no-unreachable`. **Purity block** for `src/sim/** src/levels/** src/data/**`: `no-restricted-properties` Math.random / Date.now / performance.now; `no-restricted-globals` window, document; `no-restricted-imports` packages `three three/* postprocessing preact preact/* @preact/* tone @dimforge/*` and paths `**/render/** **/scenes/** **/ui/** **/audio/** **/transition/** **/art/**`. `src/core` is outside the block (input uses window/performance.now).
- **src-tauri/tauri.conf.json:** productName `SPADE`, version 0.1.0, identifier `com.spade.cardgame`, `frontendDist ../dist`, `devUrl http://127.0.0.1:5173`, `beforeDevCommand npm run dev`, `beforeBuildCommand npm run build`; window `main` 1600×900, min 960×540, resizable, centered, `backgroundColor #07060b`; `csp null`; bundle target `nsis`.
- **.claude/launch.json:** `{"version":"0.0.1","configurations":[{"name":"spade-dev","runtimeExecutable":"npm","runtimeArgs":["run","dev"],"port":5173,"url":"http://127.0.0.1:5173"}]}`

## 3. Controller (`src/sim/platformer/controller.ts`)

`TICK_HZ=120`, `DT=1/120`, `ticks(s)=Math.round(s*120)`. Units: tiles, tiles/s, tiles/s², ticks. `FEEL` (as const):

| Constant | Value |
|---|---|
| hitboxW × hitboxH | 0.7 × 1.3 tiles = **22 × 42 sub-units at SUB=32 = exactly 11 × 21 px** |
| run / accelGround / accelAir / decelGround / decelAir | 9 / 90 / 60 / 110 / 60 |
| jumpHeight / jumpTime | 4.2 / 0.36 → `GRAVITY = 2h/t² ≈ 64.81`, `JUMP_V = 2h/t ≈ 23.33` |
| fallMult / maxFall | 1.6 (when vy > 0, y down) / 26 |
| jumpCut | 0.45 (vy × 0.45 on release while rising) |
| apexThreshold / apexMult | 2 / 0.5 (while \|vy\| < 2, jump held, airborne) |
| coyoteTicks / bufferTicks | ticks(0.10) = 12 / ticks(0.12) = 14 |
| cornerCorrection | 0.3 tiles (10 sub-units); upward moves only, prefers input direction |
| attackTicks / attackActiveTicks | ticks(0.28) = 34 / 7; cooldown `max(8, round(34/attackSpeed))` |
| slashW × slashH / damage | 1.6 × 1.0 / 10 |
| pogoVy | 18 (`vy = min(vy, -18)`), refreshes air jumps and dash charge |
| iframesTicks | 120 |
| knockVx / knockVy / knockTicks | 8 / 10 / ticks(0.12) = 14 (no control) |
| hitStopHit / Kill / Parry / Hurt | 6 / 10 / 18 (unused) / 10 |
| dashTicks / dashDistance / dashCooldownTicks | 19 / 6.5 / 60 (`DASH_V ≈ 41.05`; counter set to 60+19 at dash start); gravity off, no i-frames, 1 per airtime, only if `mods.dash` |
| bounceVy / updraftAccel / updraftMax | 30 / 150 / 14 |

Other behaviour: double jump from `MoveMods.airJumps`, `vy = -JUMP_V*sqrt(airJumpHeight)`; Down+Jump on a one-way sets `dropThrough = 10` ticks; `land` fires only when `airTicks > 6`.

API (functions, no class): `MoveMods {moveSpeed, accel, airJumps, airJumpHeight, dash, attackSpeed}`, `BASE_MODS = {1, 1, 0, 0.85, false, 1}`; `PlayerInput {left, right, up, down, jumpPressed, jumpHeld, attackPressed, dashPressed, interactPressed?, abilityQ?, abilityE?, abilityR?, potion?, aimX?, aimY?}`, `NO_INPUT`; `SlashDir = 'side'|'up'|'down'`; `PlayerState extends Body {vx, vy, facing, grounded, coyote, buffer, jumping, airJumps, dashCharges, dashTicks, dashCooldown, dashDir, attackCooldown, attackActive, attackDir, swing, pogoed, iframes, knock, dropThrough, airTicks, dead}`; `ControllerEnv {map, mods, pogoProbe?(x0,y0,x1,y1), emit?(ev)}`; `createPlayer(xTiles, yFeetTiles)`, `stepPlayer(p, inp, env)`, `slashBox(p, out?)`, `touchesHazard(map, body)`, `knockback(p, fromX, iframesBonusTicks=0)`, `playerCenter(body)`, `teleport(p, xCenter, yFeet)`. Emits `slash:side|up|down`, `jump`, `airJump`, `dash`, `land`, `bounce`, `pogo`.

## 4. Collision and tiles

- **collide.ts:** `SUB=32`; `Body {x, y, w, h, remX, remY}` in integer sub-units, top-left origin. `overlapsSolid`, `oneWayBelow`, `onGround(map, b, dropThrough)`, `tilesUnderFeet`, `moveX(map, b, amount): blocked`, `moveY(map, b, amount, dropThrough, cornerCorrect, preferDir)`, `boxesOverlap`, `bodyBox`.
- **tilemap.ts:** `const enum T {Empty=0, Solid, OneWay, Spike, Crumble, Breakable, Liquid, Updraft, Vine, Bounce, Gate, Door, Bridge, Frame}`; state bits `S_OPEN=1, S_GONE=2, S_LIT=4, S_SHAKING=8`; `CRUMBLE_DELAY=60`, `CRUMBLE_RESPAWN=360` ticks (retry every 10 if occupied). `class TileMap(w, h, tiles?)` with `tiles`, `state: Uint8Array`, `timer: Uint16Array`, `spikeDir` (0 floor, 1 ceiling, 2 left wall, 3 right wall); out of bounds = Frame and solid. Solid: Solid, Frame, Bounce; Crumble/Breakable unless GONE; Gate/Door unless OPEN; Bridge is one-way only while LIT. **Vine has no sim behaviour** (non-solid). Liquid hurts once the body's bottom is > 0.35 tile below the tile top.

## 5. Levels (`src/levels/`)

- Sections `@meta`, `@grid`, `@entities`; unknown `@x` throws; `//` comments allowed; blank grid lines skipped; rows trimmed.
- `@meta`: `title:` takes the rest of its line; other lines hold pairs `(\w+)\s*:\s*(\S+)`. Defaults: id = file path, archetype pilgrim, orientation portrait, size S, music `default`; `suit` accepts clubs|spades|diamonds|hearts|c|s|d|h; `rank: none` → null.
- Objective by archetype: labyrinth → keys; hunt → bearers; siege → sentinels; knave/matriarch/sovereign/void → boss; ambush/crucible → arenas; anything else → exit open from the start.
- `CARD_SIZES` (with frame, portrait W×H): S 50×70, M 60×84, L 70×98, A 30×42; `FRAME=2` → interiors S 46×66, M 56×80, L 66×94, A 26×38. Frame cells = `T.Frame`; outer radius 6, interior corners filled at radius 4, cell-centre test.
- Legend (`GLYPH_TILE`): tiles `#` `=` `^` `C` `B` `~` `w` `v` `b` `G` `D` `_`; markers `S` (exactly 1) `X` `p` `k` `o` `L` `!` `F` `T` `[` `]` `.`. `@entities` chars are checked first and override glyphs; unknown char = build error. Door cells grouped 4-connected → nearest lever; bridge cells → nearest flower.
- Entity lines `^(\S)\s*:\s*(\w+)(.*)$`; params in use: patrol, wave, facing, bearer=1, elite=1 (HP ×2.2), speed, delay, mount=chain. Spawn at cell centre; `wave>0` inside an arena is deferred to that wave.
- Pips: tolerance 10 tiles; columns L .25 / C .5 / R .75; landscape (x, y) → (1−y, x); matched **greedily** to distinct spots (`matchPips`).
- Validator checks: (1) build errors (rows, columns, unknown glyph, spawn ≠ 1, unpaired arena corners); (2) ≥1 `X`; (3) ranks 2–10 pip count = rank, each within 10 tiles of its matched spot; (4) threat within budget ±15% (`4+3(rank−2)`); (5) every spike has a solid 4-neighbour; (6) bridge without flower = error, bridge cell > 18 tiles from its flower = warning; (7) stop on dimension/spawn errors; (8) base-kit reachability to a fixed point (≤ 8 passes; gates open; doors open once their lever is touched within 1 tile; bridges light once their flower is) — errors for spawn never landing, unreachable exit, untouched pip/key, lever not within 1 tile, arena never touched, bearer not within patrol+1; (9) softlocks by reverse BFS; (10) iris/yasuo/both kits fill `reachAny` only (skipped by `--fast`). Macros: jump holds 3/9/18/40 ticks; air steering switches at 14/26/16; neutral jumps switch at 20; pogo macros only if the map has spikes; Iris air jumps at 12/24/36; Yasuo dashes at 0/10/22; ≤ 420 ticks per macro (60 for walks); start x-offsets [.5, .36, .64, .22, .78]; crumble and breakable count as solid. `reachAscii`: `:` base, `+` boon-only, `.` never.
- Loading (`index.ts`): `import.meta.glob('./**/*.lvl', {query:'?raw', import:'default', eager:true})`; id = uppercased basename; `hasLevel`, `levelIds`, `loadLevel` (cached). Fallbacks in Game: number card without file → `WORKED2C`, everything else → `GRAYBOX` (no `RULES.lvl` exists).
- `3C.lvl` (The Snuffed Chapel, ambush, S portrait, `music: clubs_tense`) uses `1: glowmite patrol=2 wave=1`, `2: lumen_angler wave=1`, `3: lantern_monk wave=2`, `4: glowmite patrol=1 wave=2`.

## 6. Core (`src/core/`)

- **loop.ts:** `TICK_HZ=120`, `MAX_FRAME 0.1 s`, `MAX_TICKS 8`; `LoopHooks {tick(dt); render(alpha, realDt)}`; `FixedLoop` with `acc, ticks, timeScale, paused, freezeAt, frameTimes(240)`, getters `simTime`, `frozen`; `visualDt`, `start`, `stop`, `frame(nowMs)`, `step(n)`, `frameStats() → {p50, p90, p95}`.
- **rng.ts:** sfc32 seeded via splitmix32 (4 words) + 12 warm-up draws; `hashString` (FNV-1a), `mixSeed(a, b)`, `RngState = [n,n,n,n]`; `Rng` (`fromState, getState, setState, nextU32, next, int, intRange, range, chance, sign, pick, shuffle, gauss, binomial`); `RngStreams(seed).get(name) = new Rng(mixSeed(seed, hashString(name)))`, `remix(name, entropy)`, `snapshot()`, `restore()`; `seedFromEntropy(e) = mixSeed(e, 0x5bade)`. Streams used: `deck`, `void`, `shop`. Riffle `remix('deck', shuffles+1)`, wash `remix('deck', shuffles+101)`. LevelSim seeds its own Rng with `(run.seed ^ Math.imul(n+7, 2654435761)) >>> 0`.
- **events.ts:** `EventBus<M>` with `on` (returns unsubscribe), `once`, `emit`, `clear`. Maps: `FlowEvents {phase:{from,to}}`, `TableEvents`, `SimEventType`.
- **input.ts:** actions → defaults: left KeyA/ArrowLeft · right KeyD/ArrowRight · up KeyW/ArrowUp · down KeyS/ArrowDown · jump Space · attack Mouse0/KeyJ · dash ShiftLeft/ShiftRight/Mouse2 · abilityQ KeyQ · abilityE KeyE · abilityR KeyR · potion1–3 Digit1–3 · interact KeyF · ledger Tab · pause Escape · skip Space. `ActionFrame {held, pressed, released}`, `InputSnapshot {actions, pointerX, pointerY}`; `Input` (`setBindings, getBindings, attach, detach, sample()` once per tick, `label, override, enabled`); `pollGamepad` stub.

## 7. Deck (`src/sim/deck/`)

- **card.ts:** `Suit = 'C'|'S'|'D'|'H'`; `NumberRank = 2..10`; `FaceRank = 'J'|'Q'|'K'`; `Rank = NumberRank|FaceRank|'A'`; `CardId = string` (`2C`…`10C`, `JC`, `QC`, `KC`, `AC`, …, `JOKER_RED`, `JOKER_BLACK`, `JOKER_LOKI`, `RULES`); `CardKind = number|face|ace|joker|rules`; `JokerVariant = red|black|loki`; `CardInfo {id, kind, suit, rank, value, joker?}` with value 2–10, J 11, Q 12, K 13, A 14, jokers 15, RULES 0. `parseCardId`, `cardId`, `rankValue`, `cardShortLabel`, `cardName`, `allSuitedCards`, `isPlayingCard`, `SUIT_NAME/TITLE/GLYPH/BIOME`.
- **deck.ts:** `DeckState {draw (0 = top), discard, removed, current, played, shuffles}`; `DECK_SIZE 54`, `TIER_SIZE 18`, `HP_MULTS [1, 1.5, 2]`; `buildDeck`, `newDeckState(rng)`, `washShuffle(state, rng)`, `riffleShuffle(state, rng, forcedCut?) → {cut, drops: ('T'|'B')[]}` (GSR), `insertRules`, `drawCard` (played++ except RULES), `discardCurrent`, `peek`, `remainingPlayingCards`, `hpTier(n)`, `hpMult(n)`, `nornsAvailable`, `applyNorns(state, rng, count=3)`, `lokiAvailable`, `applyLoki(state, rng)`, `deckTotal`.

## 8. Run (`src/sim/run/`)

- **flow.ts `Phase`:** BOOT, TABLE_IDLE, SHUFFLING, SQUARED, AWAIT_FIRST_DRAW, REVEAL, DIVE_IN, LEVEL_PLAY, LEVEL_CLEAR, PULL_OUT, DISCARD, AUTO_REVEAL, VOID_TRANSITION, VOID_REVEAL, VOID_PLAY, VICTORY, DEATH, SUMMARY. `TRANSITIONS` table; `Flow {phase, events, history (≤64), can, go (throws), force}` — Game nearly always calls `force`.
- **runState.ts `RunState`:** seed, rng, deck, hearts, maxHearts, gold, boons, raSpent, nornsWoven, lokiPlayed, belt `(ItemId|null)[]`, deathDefiance, whetstones, brewCards, lensReveal, secondWindUsed, metaRanks, `voidOrder` (bishop|cultist|horror|angel|god), voidIndex, stats `{cardsCleared, enemiesSlain, goldEarned, damageTaken, ticks, fullSuits}`, umbraEarned, starglassEarned, starglassFrac. `SerializedRun = RunState − rng + {version:1, rng: Record<string, RngState>}`. `BASE_MAX_HEARTS 10`, `MAX_HEARTS_CAP 14`, `BASE_BELT 2`. Mods: damage ×1.2 Fenrir × (1+0.08·whetstones) × (1+0.04·keen_edge) × 1.3 while brew; Hermes speed 1.2 / accel 1.15; Iris 1 air jump at 0.85 height; Fenrir attackSpeed 1.25; Beowulf crit 0.1; i-frames +0.15 s × steady_heart.
- **rewards.ts:** clear gold 5+2×rank, J 35, Q 40, K 45, Ace/Jokers/RULES 0; Fafnir base×1.4+5; Fortune's Favor `round(base×(1+0.05×rank))` on every source; Full Suit +5×rank gold +1 Umbra; face clear heal 1, +1 Umbra, +0.1 Starglass fraction; Ace +2 Umbra +1 Starglass; every 6th card cleared +1 Umbra. Hoard: 60+int(31)+15×(tier+1) gold, or Heart Vessel (+1 max, else heal 3), or a random potion (40 gold if the belt is full). Urns 3–6 gold; enemy gold default 1, elite 3.

## 9. Profile and saves

- `Profile {version, flags {rulesSeen, firstClears}, umbra, starglass, metaRanks, cosmeticsOwned, cosmeticsEquipped {mask, cloak, trail, cardback, felt}, settings {musicVolume .6, sfxVolume .8, uiVolume .7, masterVolume .8, screenShake 1, flashReduction, quality 'auto'|'low'|'med'|'high', showFps, bindings}, stats {runs, wins, deaths, cardsCleared, bestCards}}`; `PROFILE_VERSION 1`; `migrations[v]` upgrades v → v+1; `migrateProfile` deep-merges over `newProfile()`.
- `SaveService {kind: 'memory'|'local'|'remote'; loadProfile; saveProfile; loadRun; saveRun; clearRun}` (Promises); `AuthService {signedIn, signIn, signOut, userId}`. `MemoryAdapter` default; `LocalStorageAdapter` keys `spade.profile.v1`, `spade.run.v1`; `RemoteAdapter(auth, endpoint)` throws; `NoAuth` stub. Selection: `?save=local` → LocalStorage. Profile saved on clear and on death; **`saveRun` never called**.

## 10. Entities (`src/sim/entities/`, `src/sim/level/`)

- `Entity` (abstract): id, kind (enemy|boss|prop|pickup|projectile|hazard|effect), type, x, y (box centre, y down), w, h, vx, vy, facing, hp, maxHp, alive, dead, hurtbox, pogoable, contact (hearts on touch), lastSwing, flash, anim, animT, role, tags, params, age; `box()`, `attackBox()`, `attackDamage()`, `tick(sim)`, `onHit(sim, HitInfo)`, `onTouchPlayer`, `interactLabel`, `onInteract`. `HitInfo {damage, dx, dy, source: 'slash'|'pogo'|'ability'|'hazard'|'ra', crit, swing}`.
- `Enemy(sim, EnemyConfig, x, y, params)`; `EnemyConfig {id, role, hp?, w, h, speed, contact?, flying?, knock?, gold?, heavy?}`; helpers `walk, fly, patrol, flee, bearerFlee, canSee, floorAhead, wallAhead, blocks, die`; HP `round(roleHP × (elite ? 2.2 : 1) × sim.hpMult)`; crit kills non-boss / ×2 boss; non-heavy knockback 7 + 10 ticks stagger; blocked hits emit `block`.
- `Boss extends Enemy`: `BossAttack {name, windup, active, recover, weight, minPhase?, maxPhase?, cooldown?, start?, windupTick?, activeTick?, recoverTick?, usable?}`; `bstate` intro|idle|windup|active|recover|stunned; `MIN_WINDUP 54`, `introTicks 216`, `idleTicks 48`, `phaseAt [0.5]`, `stunTicks 600`; weighted choice excluding the last attack and cooldowns; emits `bossIntro:<type>`, `tell:<name>`, `boss:phase`, `bossDefeated:<type>`.
- Clubs kits (`bosses/clubs/core.ts`): Knave lunge 72/100/96 weight 3, feint windup 60; Matriarch 3 Wards × 30 HP, stun 600; Sovereign armoured front, heavy 2, slam 84, cleave 78, decree 96 (windups).
- Damage flow: `resolveSlash` (damage = FEEL.damage × mods.damage, ≤ 1 hit per swing per target) → flash 10, hit-stop 6/10 → `hit` event; player hurt via `contactDamage` or `attackBoxes` → `hurtPlayer`; other damage via `damageEntity(e, dmg, source)`.
- Registry: `registerEntity(type, (sim, x, y, params) => Entity)`, `spawnEntity`; `factory.ts` imports every module. Registered non-enemy types: dummy, stalactite, rising_dark, rising_cloud, wildfire, rockslide, fountain, hoard, arena_lantern, moth. **No moving-platform entity exists.**
- `SimEventType`: jump, airJump, land, dash, bounce, pogo, slash, hit, kill, hurt, hazard, respawn, death, pip, fullSuit, gold, urn, break, lever, flower, key, exitOpen, clear, gate, shake, spawn, custom (`"<type>:<cue>"`).
- Clubs roster (`data/enemies.ts`): glowmite crawler 20/1 · wisp flitter 20/1.5 · lantern_monk ranged 30/2 · lumen_angler lurker 30/2 · candlewarden warden 60/3 · quartz_hulk brute 80/4 · moth_mother summoner 50/4 · prism_sentinel sentinel 40/2.5 · lantern_revenant elite 150/8; moth 6 HP (threat 0). Bosses: lamplit_knave 300 (idle 54 → 40), queen_of_lanterns 360 (50 → 38), king_beneath 420 (60 → 48).

## 11. Data (`src/data/`)

All 13 boon prices and 8 item prices match `DESIGN_BIBLE.md`. `BoonMech {id, rank, price, slot: 'passive'|'Q'|'E'|'R'|'oneshot', effect, emblem}` + csv `{name, flavour}` (`?raw` import); `gamblePrice()` = mean = 200. `ItemDef {id, name, effect, price, belt, stock, emblem}`. `MetaDef {id, name, perRank, costs}`; `CosmeticDef {id, kind, name, price, unlock?: 'win'}` (26 entries). `BiomePalette {skyTop, skyBottom, skyMid?, fogLow, fogHigh, far, mid, near, fore, terrainBase, terrainInterior, edgeBand, edgeEmissive, accent, ambient, ambientIntensity, key, ui}` (HD-era; superseded).

## 12. Debug

- URL flags (bool = present and not 0/false): `card` (re-entered after each clear), `suit` C|S|D|H, `seed`, `gold`, `tier` 1–3, `god`, `fps`, `skipShuffle`, `save=local`, `quality=low|med|high`, `timeScale`, `freezeTime` (bare = 1.5; forces noGrain), `noGrain`, `view=sheet`, `hearts`. Parsed but unused: `void`, `boons`, `hitboxes`, `scene`, `debug`, `noPost`, `char`, `test`.
- `window.__SPADE__`: `ready`, `pause`, `resume`, `step(n)`, `setInput(actions|null)`, `playReplay` (throws, not wired), `getState()` (phase, world, seed, gold, hearts, card, deck, table, level{player…}, profile), `loadCard(id)`, `grant({boons, gold, hearts, items})` (items ignored), `profile()`, `perf()`, `errors[]`; Game adds `table {riffle, wash, gather, draw, dragTopCard}`, `clearLevel()`, `spawn(type, dx=6, dy=0, params)`, `teleport(x, y)`, `killAll()`, `entities()`, `sfx`, `reveal`; main.ts adds `game`.

## 13. Tools (`tools/`)

- `validate-levels.ts` (`levels:check [ids] [--ascii] [--fast]`) → `artifacts/levels/<ID>.reach.png`, exit 1 on failure.
- `preview-levels.ts` (`levels:preview [ids]`) → `artifacts/levels/<ID>.png` at 8 px/tile.
- `run-level.ts` (`level:run <ID> [--ticks=1200] [--right] [--left] [--hearts=10] [--tier=1]`) → headless LevelSim (seed 3), timeline to stdout.
- `snap.ts`: `npx tsx tools/snap.ts "<query>" <out.png> [--js=] [--wait=1500] [--size=1280x720] [--clip=x,y,w,h]`; own headless Edge (`chromium.launch({channel:'msedge'})` + SwiftShader args); base `SPADE_URL` or `http://127.0.0.1:5173/`; does not start a server; waits for `__SPADE__.ready` and for LEVEL_PLAY (120 s) when the query has `card=`; `--js` runs as an async IIFE, result logged as JSON; default output `artifacts/snap/snap.png`; prints console errors.
- `lib/levelFiles.ts`: `LEVEL_DIRS = ['src/levels/cards', 'src/levels/void', 'src/levels/test']`, `listLevelFiles`, `loadLevel(path)`, `writeLevelPng(level, file, reach?, scale=8)`.

## 14. Transitions, table, Game

- `DiveDirector`: default 1.1 s, but Game passes **1.05 s dive / 0.95 s pull-out**; cubic ease-in-out; camera slerps around a focus point, distance interpolated in log space, end pose solved from the level camera; FOV 40° → `LEVEL_FOV` 20°; portal `uMix = min(1, e/0.22)`, `uSheen = max(0, 1 − 2e)`. `portal.ts`: `levelFromCard`, `levelScale`, `createPortalMaterial`, `portalCameraMatrix`, `tableCameraFromLevel`.
- Timings (Game): manual flip 0.7 s, auto flip 0.62 s; title shown 1700 ms (first draw) / 1300 ms (auto); dive starts 0.9 s / 0.45 s after the reveal; tally 1.7 s then pull-out; next card starts 0.35 s after the pull-out ends; death → summary 1.6 s; RULES placed on top 0.9 s; auto-riffle 0.62 s. **Skip:** holding `skip` (Space) runs timers and the table ×3 outside levels and the director ×2.5.
- TableScene events: `riffleDone`, `washStart`, `gathered`, `drawn {id}`, `revealed {id}`, `discarded {id}`, `propClick {prop: 'altar'|'wardrobe'}`; modes idle|riffleSplit|riffleDrop|wash|gather|awaitDraw|holding|busy. Game adds `World = 'table'|'portal'|'level'|'sheet'`.

## 15. Audio (`src/audio/sfx.ts`)

Procedural Web Audio (no Tone.js). `Mixer` buses sfx, ui, music (`unlock`, `noise`, `tone`). Cues: cardTick(pitch), cardSnap, cardSlide, cardFlip, whoosh, riffleBurst(count, intervalMs), uiHover, uiClick, slash, hit, pogo, jump, land, dash, hurt, coin, die, enemyDie, gateSlam, chime, gulp, sip, crit, block, waveSpawn, tell, crumble, chest, stinger.

## 16. Tests (`tests/`)

arena (lock-in, waves, gate reopen) · bearers (flee, cower, Hunt count) · cardPhysics (rest, wash without tunnelling, discards freeze) · clubsBosses (intro, ≥ 3 attacks, windups ≥ 0.45 s, 50% phase, determinism, bot can win; Wards, armour, lanterns) · clubsEnemies (factory HP, terrain safety, twists, determinism) · controller (derived constants, apex, cut, run, coyote, buffer, pogo; validator on GRAYBOX + softlock case) · deck (54, seeded shuffle, GSR, RULES, tiers, Norns, Loki) · determinism (GRAYBOX hash every 60 ticks) · hazards (stalactite, rising dark) · rng (determinism, round-trip, stream independence, int range) · sanctum (sip and gulp) · save (round-trips, v0 migration) · terrain (contour ≤ 0.15 tile, SDF) · e2e/smoke (riffle, RULES dive, 13 card screenshots, fountain, hoard, court boss, Clubs-only full run, death → summary).

## 17. History

`0bd72e2` M0+M1 scaffold, skills, docs, table, deck · `b47c83e` M2 platformer core, level format, validator · `7c78519` M3 the look (SDF terrain, parallax, lights, Pip rig, VFX) · `748a337` M4 portal dive, clear flow, HUD, Ledger, pause · `da9e80c` M5 Clubs slice (9 enemies, 13 cards, 3 court bosses). Untracked: `docs/SHUFFLE_SCENE.md`, empty `src/levels/void/`.
