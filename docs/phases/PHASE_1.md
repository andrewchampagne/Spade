# Phase 1: planning and architecture (the brief)

> This brief is about 19 KB, over the 15 KB cap for briefs, because §4 carries the porting facts that Phase 1 moves into `ARCHITECTURE.md`. The briefs Phase 1 writes must stay within the cap.

**One Max session; it may be split into parts.** The user may stop at about 60% context, so keep `PROGRESS.md`'s Handoff current after every task.

**Goal.** Turn `docs/MASTER_PLAN.md` into the spec every later session builds from, plus a scaffold that compiles. Concretely:
- the bible and the architecture doc;
- the data schemas as TypeScript types;
- the project skills;
- the briefs for Phases 2, 3 and 4;
- the final `CLAUDE.md` and `PROGRESS.md`.

**No gameplay code.** That is Phase 2.

**Most important rule.** The master plan's **locked decisions are settled.** Expand and sharpen them; don't re-decide them. Anything that truly needs changing goes to the user as a one-line question.

## 1. Read first (about 95 KB, this brief included)

1. `CLAUDE.md`, then the Handoff in `PROGRESS.md`.
2. `docs/MASTER_PLAN.md`: all of it. It is the source of truth.
3. `docs/reference/ORIGINAL_PROMPT.md`: the user's words. Every sentence must end up traced (P1-T03, Appendix A).
4. `docs/reference/V1_LESSONS.md`: the anti-goals.
5. `docs/reference/SHUFFLE_SCENE.md`: the table the user loves.

**Mine on demand; don't read whole.** These are read-only:
- **v1's bible** `D:\ProductionLevelProducts\Spade\DESIGN_BIBLE.md` (152 KB). Use Grep and section reads; §2 below says which sections feed what.
- `docs/reference/DEMO_FACTS.md`: the demo's numbers, already extracted.
- **The demo's code**, `C:\dev\Spade` (it builds; `node_modules` is present). Also **v1's code**, `D:\ProductionLevelProducts\Spade\src`, which has no `node_modules`.
- **v1's skills**, `D:\ProductionLevelProducts\Spade\.claude\skills\*\SKILL.md`, to port and slim down.

## 2. Mining map: v1 bible → v2 `DESIGN_BIBLE.md`

| v2 § | Take from v1 BIBLE | Keep | Cut or simplify |
|---|---|---|---|
| §0 Locked decisions | master plan §1–§3 | Everything there | v1 §0's 480×270 grid (v2 uses 640×360) |
| §1 Pillars and tone | v1 §1 | Hollow Knight mood a shade darker, a splash of Hades, silhouette-first readability | — |
| §2 Nil and controls | v1 §2.2, master plan §9 | Look, palette, hitbox, animation list, the controls table | — |
| §3 Feel | v1 §5.2–§5.5, DEMO_FACTS §3 | Every movement constant, camera, hearts, i-frames, hit-stop, knockback, the base-kit rule | — |
| §4 Run flow and deck | v1 §3.1, §3.3, §3.6, §4 | Table flow and timings, RULES card, deck build, tiers, holo roll | Dealer lines; Ledger screen |
| §5 Card sizes and level rules | master plan §3, v1 §14.2–§14.4 | The size formula and table, frame, corner indices, the "full" authoring rules, pip spots | §14.7 fullness lints |
| §6 Rank setups | master plan §5, v1 §14.1 | The 2–10 setups, threat budget, the 4 pursuit threats, the objective kit | Labyrinth keys and levers (replaced by The Nest) |
| §7 Combat and weapons | v1 §6.1–§6.2, §6.5 | The Edge, Maul, Darts, Rapier; the damage pipeline; the Prism Reel (from §6.3) | Resonance, Overflow, the Mirror's same-suit outcome |
| §8 Boons | v1 §7, `data/boons.csv` | The 13 effects, prices, ability timings, icons | — |
| §9 Shop and reels | v1 §9, §2.4 | Motley, tent layout, the 5 wares (master plan §11), Fool's Fortune | Belt slots beyond potions, Scrying Lens, extra Loki pedestal, 40 barks (8–12 is plenty) |
| §10 Sanctum | v1 §10 | Fountain (both sips), the chest | Umbra and Starglass rewards |
| §11 Economy and difficulty | v1 §8.1–§8.2, §17 | Gold sources, targets, healing budget, pacing | §8.3–§8.7 (Altar, Wardrobe, meta) |
| §12 Biomes and palettes | v1 §11, §12 | The 4 palettes (hex), mood, traversal mechanics, size classes, the readability rules | — |
| §13 Enemies | v1 §13 | 7 roles × 4 suits (master plan §6): behavior, HP, size, tells | Lurker and Summoner roles |
| §14 Courts | v1 §15 | Jack, Queen, King mechanics; the state machine; 12 suit variants | — |
| §15 Void and God | v1 §16 | Bishop, Cultist, Horror (2 phases each); God of Spades (3 phases); a **4-card hand** | Seraph, Hollow Fool, Unsuited; Lesser and Ascended forms |
| §16 Audio | v1 §18 | Direction, keys and meters, cue list, the two fountain sips | 32 kHz crush, per-biome convolution reverb |
| §17 UI and HUD | v1 §19 | HUD layout, fonts, panels, boss bars, summary screens | Cosmetic screens |
| App. A | `ORIGINAL_PROMPT.md` | Every user sentence → its § | — |

**At the top of the bible:** a "who reads which §" map. Phase 2 reads all of it. Each Phase 3 stream reads §0–§3 plus its own sections.

## 3. Tasks

After every task: the checks pass → tick it in `PROGRESS.md` → rewrite the Handoff → commit on `main`.

### P1-T01: Repo, references, bedrock inventory, two questions
*(Done. After Phase 1 the user replaced bedrock io with their sample packs: see `docs/ART_SOURCES.md`.)*
- `git init -b main` and set `core.autocrlf false`. Add a `.gitattributes` with `* text=auto eol=lf` plus binary rules for images, audio and fonts. Add a `.gitignore` (node_modules, dist, artifacts, test-results).
- Read §1.
- **Take an inventory of `assets/source/bedrock/`:**
  - the license or source;
  - file groups: characters, enemies, tiles, backgrounds, UI, effects;
  - frame sizes and palettes;
  - what could map to Nil, to enemies in each suit, to tilesets, to icons.

  Write it as the first section of `docs/ART_SOURCES.md`. If the folder holds only the README, write "not yet supplied; Phase 2 starts with code-authored sprites and switches when it arrives".
- **Ask the user two one-line questions together:**
  1. "Rename *Boon of Yasuo* (a Riot character) to *Boon of Fūjin*?"
  2. "Your answer 'just 3 void bosses' is recorded as a 4-card Void hand: Bishop, Cultist and Horror in random order, then the God. Correct?"

  Record the answers in the decisions table and in `ORIGINAL_PROMPT.md` §4.
- **Done-check:** the first commit; `ART_SOURCES.md` exists.

### P1-T02: Scaffold and schemas
**Pins.** Write `package.json` with the master plan §1 versions pinned exactly, including the dev-tooling and font rows. Keep §1's version constraints. First check that `phaser@3.90.0` and the rest install. If a pin fails, use the nearest version that installs and log it as a decision.

**Scripts.** Each one either works or is a stub that prints "Phase 2: not yet":

| Script | Does |
|---|---|
| `dev` | Vite on port 5190, overridable with `SPADE_PORT` |
| `build` | Production build |
| `typecheck` | `tsc --noEmit` |
| `lint` | ESLint |
| `test` | Vitest |
| `e2e` | Playwright |
| `levels:check` | Level validator (stub) |
| `levels:preview` | Level PNG preview (stub) |
| `art:build` | Sprite grids → atlases (stub) |
| `art:sheet` | Review sheet for a sprite (stub) |
| `remap` | Palette remap for imported art (stub) |
| `snap` | Screenshot a running page (stub) |
| `sim:economy` | Economy simulation (stub) |

**Configs:**
- `tsconfig` (strict).
- `vite.config.ts`.
- `vitest.config.ts`.
- `playwright.config.ts`.
- `eslint.config.js`. Include the **purity rule**: `src/sim/**` and every `src/content/**` file except `*.view.ts(x)` may not import phaser, three, preact or DOM-only modules, and may not use `Math.random` or `Date.now`. The convention is fixed in the master plan's architecture sketch; ARCHITECTURE restates it.

**Folders.** Create the master plan's folder tree. Every empty folder gets a one-line `README.md` saying what goes in it.

**Schemas.** `src/schema/*.ts`, as types only, with a JSDoc on each field:

| Type | What it describes |
|---|---|
| `CardId`, `Suit`, `Rank` | Card ids: `2C` … `10C` … `KS` (tens are written `10`, as in the demo), `AC`…`AS`, `JK1`, `JK2`, `JKL1`… (Jokers made by Loki), `RULES`, `V-BISHOP`, `V-CULTIST`, `V-HORROR`, `GOD` |
| `LevelDef` | id, orientation, interior grid, legend, rooms?, music?, notes; its size comes from the rank |
| `EntityPlacement` | One placed entity in a level |
| `EnemyDef` | id, suit, role, size class, hp, contact damage, gold, hitbox; `brain` signature; view data |
| `BossDef` | Phases, attack table, bar style |
| `BoonDef` | CSV row + price + kind (passive, active, oneShot) + key + cooldown |
| `WareDef` | Shop ware |
| `WeaponDef` | Damage, chain, timings, hitboxes, pogo |
| `RunState` | deck, n, hearts, maxHearts, gold, boons, weapon, potions, deathDefiance, raUsed, strength stacks, flags |
| `Profile` and `SaveStore` | Profile data; `load`/`save`, a memory implementation, local behind a flag |
| `ContentPack` | The registration API |

Also a stub `src/main.ts` that boots a blank 640×360 canvas, ink letterbox, integer-scaled.

**Done-check:** `npm run typecheck`, `npm run lint` and `npm test` (one trivial test) are green. `npm run dev` serves the blank page on 5190, checked with one Playwright smoke or a screenshot.

### P1-T03: `DESIGN_BIBLE.md` (root, 60 KB or less)
- Follow §2's map.
- Every number is a **starting value**. Write that in the header, plus the rule that once a number is in code, the code is the source of truth.
- Use tables over prose.
- Give each enemy, boss and weapon a compact spec block: role, size, HP, moves with tells and timings, counterplay.
- **Done-check:**
  - 60 KB or less;
  - Appendix A traces every user sentence in `ORIGINAL_PROMPT.md` §1–§5;
  - nothing from the cut list (master plan §16) appears except as "cut".

### P1-T04: `ARCHITECTURE.md` (root, 35 KB or less)
1. **Stack and pins.**
2. **Folder map and ownership.** Phase 3's stream folders. Frozen versus open files.
3. **The loop.** A 120 Hz fixed tick plus render interpolation. Only one world simulates at a time; Phaser renders on demand during the dive (see the master plan's "Transition").
4. **Module contracts:**
   - the Game flow FSM (states and transitions);
   - the sim ↔ LevelScene boundary;
   - the content registry and its fallbacks: graybox level, placeholder enemy, test boss, inert marker;
   - the UI store (Preact signals) and events;
   - the SaveStore;
   - **the Phase 3 seams** (master plan architecture sketch): overlay registry, cue and song registry, weapon behavior hooks, table-sequence hook, card-face painters. List which files are frozen contracts and which belong to UIAUDIO.
5. **Level format:**
   - the glyph table;
   - the legend;
   - the builder (frame, rounded corners, corner indices, autotile 47-blob, backwall);
   - the validator (`levels:check`): parse, size, frame, seal count, ids resolve, reachability BFS with no boons.
6. **Transition contract:** the level miniature texture, the screen-space portal and the Bayer dissolve, the camera ease, the discard snapshot.
7. **Rendering:**
   - the 640×360 grid and the integer scaler;
   - Phaser config (`pixelArt`, `roundPixels`);
   - layers: backdrops, tiles, actors, foreground, light layer, VFX;
   - the table's pixel post, ported from v1.
8. **Art pipeline:**
   - the grid sprite format;
   - atlas build;
   - remap;
   - provenance in `ART_SOURCES.md`;
   - review sheets.
9. **Audio engine:** sfx synth, sequencer song format, buses.
10. **Debug:** URL flags and `window.__SPADE__`.
11. **Testing:** unit, e2e, the snap tool.
12. **Git:** branches and worktrees, ports (main 5190; streams 5191–5198), the merge order.
13. **Porting map:** every file to copy from the demo or v1, its line count and what it needs stubbed. Use the list in §4 of this brief.
14. **Gotchas:** from v1's `PROGRESS.md`; carry over the relevant ones (§4 of this brief).

**Done-check:** 35 KB or less. Schemas are referenced by file path, not copied.

### P1-T05: Skills and launch configs
- Write `.claude/skills/<name>/SKILL.md`, each 6 KB or less, ending in a checklist:
  - `spade-pixel-art`: grid, palettes, silhouette-first readability, outlines, frame budgets, remap rules, review checklist;
  - `platformer-feel`: the controller, techniques, juice, the Phaser view pitfalls;
  - `card-table-physics`: port v1's `rapier-card-physics`, nearly whole;
  - `card-level-authoring`: format, sizes, setups, the "full" rules, checklist;
  - `boss-design`: state machine, telegraphs, fairness, phases;
  - `spade-playtest`: commands, flags, snaps, what to look at.
- Write `.claude/launch.json`: `spade` on 5190, then `spade-clubs` 5191, `spade-spades` 5192, `spade-diamonds` 5193, `spade-hearts` 5194, `spade-court` 5195, `spade-void` 5196, `spade-bazaar` 5197, `spade-uiaudio` 5198. Pass each port as `npm run dev -- --port <n> --strictPort`.
- **Done-check:** the sizes hold, and every skill links to a bible or architecture § instead of copying numbers.

### P1-T06: `docs/phases/PHASE_2.md` (15 KB or less)
- Refine the master plan's P2-T01 … P2-T17 into tasks with work, files and **done-checks**.
- Keep **"playable 4♣ with Nil and the Monk by the end of part 1"** as the order rule. The table port (P2-T11) can come after the level.
- End with the user's playtest gate (P2-T17) and the Phase 3 handoff (P2-T16): freeze the framework, create the stream folders and `progress/P3-<STREAM>.md` from a template, `git tag slice`.

### P1-T07: Eight `docs/phases/PHASE_3_<STREAM>.md` (15 KB or less each)
- Streams: CLUBS, SPADES, DIAMONDS, HEARTS, COURT, VOID, BAZAAR, UIAUDIO.
- Same outline for each:
  1. Goal.
  2. Read list: §s only.
  3. What Phase 2 provides.
  4. Owned folders and port.
  5. Deliverables: the master plan's stream table, expanded into checklists.
  6. Order of work: content that proves the stream's look first, then breadth.
  7. Gate.
  8. **Shared rules block, word for word in all 8:** ownership, frozen framework, the requests list in the stream's progress file, reach other packs by id, worktree/branch commands, progress protocol.
- A suit stream's 9 levels: author small to large (2 → 10), and review each level's snap before the next.

### P1-T08: `docs/phases/PHASE_4.md` (15 KB or less)
- The master plan's P4 tasks with done-checks.
- The merge recipe per stream (`git merge --no-ff p3/<stream>`, the gate after each).
- The full-run e2e design: `__SPADE__.clearLevel()` driven, from RULES to the God.
- Balance method: `sim:economy` plus a difficulty spot-check sheet.
- The Tauri steps: copy `src-tauri` from the demo, `CARGO_NET_OFFLINE=true`.

### P1-T09: Final `CLAUDE.md`, `PROGRESS.md`, `docs/KICKOFFS.md`; palette sheet
- **`CLAUDE.md`** (8 KB or less) gets its final form. Keep the bootstrap's 6 rules and protocol. Make the read order phase-aware. Add commands and debug flags.
- **`PROGRESS.md`:**
  - Handoff at the top (3 KB or less);
  - checklists for P1, P2 and P4 (each stream keeps its own file in P3);
  - known bugs;
  - decisions;
  - stream requests (filled in Phase 4);
  - session log.
- **`docs/KICKOFFS.md`:** make sure every kickoff line still matches.
- **`tools/palette-sheet.ts`** writes `docs/art/palettes.png`: each biome's ramps labelled, plus the UI, table and Void palettes. **Open the PNG and look at it.**
- **Done-check:** the sizes hold, and the palette sheet has been reviewed.

### P1-T10: Cold read and sign-off
- **Spawn two fresh subagents.** Give them no context beyond the repo path and their role:
  - (a) "You are the Phase 2 session. Read only what CLAUDE.md tells you. List every ambiguity, contradiction, missing number or missing file you would hit."
  - (b) The same, as the HEARTS stream.
- Fix every real finding and log the count in the session log.
- **Ask the user for sign-off.** Send a summary of about 15 lines (stack, look, sizes, setups, rosters, bosses, the phase plan) plus the palette sheet.
- Point the Handoff to **P2-T01**.
- **Done-check:** findings fixed, the user's answer recorded, final commit.

## 4. Porting facts (for ARCHITECTURE §13 and §14)

Line counts are approximate.

**From the demo (`C:\dev\Spade`), port nearly as-is:**

| Area | Files |
|---|---|
| Table | `src/scenes/table/TableScene.ts` (843), `props.ts` (567; drop the Altar and Wardrobe), `cards/geometry.ts` (130, includes `BEND_GLSL`), `cards/deckMesh.ts` (225), `cards/backArt.ts` (249), `cards/pips.ts` (35), `physics/cardPhysics.ts` (480) |
| Deck sim | `src/sim/deck/deck.ts` (158), `card.ts` (101) |
| Platformer | `src/sim/platformer/controller.ts` (419), `collide.ts`, `tilemap.ts`. These are pure, with no outside imports |
| Core | `src/core/rng.ts` (180), `events.ts` (34), `loop.ts` (94) |
| Transition | `src/transition/director.ts` (98) |
| Audio | `src/audio/sfx.ts` (232; the card cues) |
| UI | `src/ui/TablePrompt.tsx`, `store.ts`, `app.css`, `theme.css` |
| Tests | `deck.test.ts`, `cardPhysics.test.ts`, `rng.test.ts` |
| Glue | Table wiring in `src/game/Game.ts`: lines 194–277, 356–463, 797–928 |

**From v1 (`D:\ProductionLevelProducts\Spade\src`), the pixel-table pieces:**
- `render/frame.ts` (74), `render/pixelRenderer.ts` (256), `render/tablePost.ts` (217), plus `rgba` and `toOklab` from `art/color.ts`.
  - **Re-grid them.** `frame.ts` hardcodes `GRID = { H: 270, W_MIN: 480, W_MAX: 640 }`. v2 is a fixed 640×360.
  - **Drop pixelRenderer's "sharp bilinear" mode.** v2 uses integer nearest-neighbour only, with an ink letterbox.
- `scenes/transition/portal.ts` (148): the screen-space portal and `diveEndPose`.
  - It imports `ActiveCardMesh` and `FacePatch` from **v1's** `scenes/table/cards/deckMesh.ts`, which adds `createFaceMaterial`. Port v1's `deckMesh.ts`, not the demo's.
- **Other v1 dependencies these pull in.** Port them, or swap in the small equivalents:
  - `art/palette.ts`: the `UI` and `TABLE` palettes.
  - `art/image.ts`: `PixelImage`, used by `pixelRenderer` and `tableSprites`.
  - `art/cardFace.ts`: only `FACE_W`/`FACE_H` (126×176). v2 writes its own simpler faces.
- `scenes/table/shuffle/spill.ts`: the jitter fix.
- `art/tableSprites.ts` (69): pixel flames, motes and stars.
- `scenes/table/physics/cardPhysics.ts`: the sleeping and frozen allocation skip.
- `engine/rng.ts`: `peekRemix`, `previewRiffleCut`.

**Faces:** the demo paints faces in Canvas2D with Cinzel fonts. v2 needs **126×176 pixel-art faces** instead: pixel indices and pips, a holo shimmer, RULES text in a pixel font.

**Gotchas to carry over (from v1's `PROGRESS.md`):**
- three r187 has no `PCFSoftShadowMap`, so use `PCFShadowMap`.
- The table grade works on sRGB-encoded color.
- `EffectComposer.setSize` resizes the canvas, so size the buffers by hand.
- npm 11 skips esbuild's postinstall; `tsx` still works.
- Playwright's `page.evaluate` on tsx code needs `window.__name = (f) => f`.
- UI buttons are non-focusable divs, so Space stays the game's.
- Port 5173 may be held by the user's demo server: never stop it.
- In Bash, never put Markdown backticks inside double quotes. Write long scripts to a file.
- v1 holds about 8 full copies of `src/` under `D:\ProductionLevelProducts\Spade\.claude\worktrees\`. Exclude them when you grep v1 (Grep glob `!**/.claude/**`).

## 5. Phase 1 gate
- Everything in §3 is ticked.
- `typecheck`, `lint` and `test` are green.
- The size caps hold.
- The cold-read findings are fixed.
- The user's sign-off is recorded.
- The Handoff names P2-T01.

**Then stop.** Phase 2 starts in a new conversation.
