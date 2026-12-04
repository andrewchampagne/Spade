# Art sources and provenance

Every imported graphic gets a row here: **source file → output → what was changed → license**. Nothing ships unaltered (the user: "make sure this game is its own"). Pipeline: `ARCHITECTURE.md` §8.

## 1. bedrock io inventory (`assets/source/bedrock/`)

**State on 2026-12-03 (P1-T01): not yet supplied.** The folder holds only its `README.md`. The user said they will add the files.

**Until it arrives:** Phase 2 starts with code-authored sprites (palette-indexed grids, `npm run art:build`) and generated tiles and backdrops. When the files arrive, the next session:
1. checks for a `LICENSE.txt` or `SOURCE.md` (no license → don't use the files; ask the user);
2. fills the table below (groups, frame sizes, palettes, what each could become);
3. swaps placeholders for remapped imports one asset at a time, adding a provenance row for each.

| Group | Files | Frame size | Palette | Could become |
|---|---|---|---|---|
| Characters | — | — | — | Nil |
| Enemies | — | — | — | suit enemies (♣ ♠ ♦ ♥) |
| Tiles | — | — | — | biome tilesets (47-blob) |
| Backgrounds | — | — | — | parallax layers |
| UI | — | — | — | panels, icons |
| Effects | — | — | — | hit sparks, glows |

**License / source:** not yet supplied.

## 2. Provenance (one row per shipped asset made from an import)

| Source file | Output | Changes | License |
|---|---|---|---|
