# What v1 taught us (read once, then keep it in mind)

v1 (`D:\ProductionLevelProducts\Spade`, 2026-12-02/03) ran 6 sessions: Phase 1 in 2 parts, Phase 2 in 4 parts. It ended with **no playable level**. Its last commit was a level *renderer* showing a test map. The design content was good; the process and the machinery were not.

## What went wrong

1. **Spec bloat.**
   - `DESIGN_BIBLE.md` was 152 KB, `ARCHITECTURE.md` 143 KB, and the briefs about 260 KB.
   - Every session spent a big share of its context just reading the docs before writing code.
   - Each new decision had to be written into two or three docs, and the cold reads found 80 inconsistencies.
2. **Building engines instead of a game.** About 5,500 lines went into:
   - an 18-layer pixel renderer with LUTs, a glow mask in the alpha byte and sharp-bilinear upscaling;
   - a procedural sprite DSL with rigs and chains;
   - an art and palette linter;
   - a bitmap-font baker with hand-patched glyphs;
   - fullness lints for levels.

   Each one was reasonable alone. Together they used up Phase 2.
3. **Too many rules and processes.** Ten hard rules, framework change requests, bible change requests, "numbers live only in the bible". Sessions spent effort complying instead of building.
4. **Scope nobody asked for:**
   - Umbra and the Inkwell Altar (meta upgrades);
   - Starglass and the Wardrobe (26 cosmetics);
   - Dealer dialogue lines;
   - weapon Resonance and Overflow perks;
   - 40 jester barks;
   - three invented Void bosses with Lesser and Ascended forms.
5. **Late feedback.** The first point where the user could *play* anything was planned for task 25 of 27 in Phase 2.

## What worked (keep it)

- **The demo's table and shuffle** (`C:\dev\Spade`). The user loves it.
  - Rapier rules: the squared deck is a frozen stack; the wash uses a light palm disc; switch a body to dynamic *then* restore its velocity; **the RNG owns card order, physics only animates it**.
- **The demo's platformer controller** (`C:\dev\Spade\src\sim\platformer\`): pure TypeScript, playtested feel constants.
- **v1's pixel-table post** (`src/render/frame.ts`, `pixelRenderer.ts`, `tablePost.ts`): renders the 3D table at the game's pixel grid with a Bayer palette pull. It fits a pixel game.
- **v1's design content** (DESIGN_BIBLE §2, §5–§19): Nil, the feel numbers, the 4 weapons, the rank setups, the enemy rosters, the court mechanics, the Void bosses, the God of Spades, prices, palettes, the HUD layout, the audio direction. Condense it; don't re-invent it.
- **Progress protocol and Handoff block.** Sessions could stop at any task and the next one resumed cleanly.

## Anti-goals for v2

1. **Respect the size caps.**
   - `DESIGN_BIBLE.md` ≤ 60 KB, `ARCHITECTURE.md` ≤ 35 KB, each brief ≤ 15 KB, each skill ≤ 6 KB.
   - A session's required reading stays at or under about 100 KB.
2. **Use Phaser for 2D, not a custom renderer.** Tools stay small (about 800 lines in total).
3. **Port, don't rewrite:** the table, the controller, the pixel post.
4. **Make Phase 2 playable by the end of its first part.**
5. **Six rules, no paperwork.** A stream's needs go in a list in its own progress file.
6. **Build what the user asked for, plus what makes it feel good.** Nothing on the master plan's cut list comes back without the user's OK.
7. **Once a number is in code, the code owns it.** The bible holds intent and starting values, and is not re-edited for tuning.
