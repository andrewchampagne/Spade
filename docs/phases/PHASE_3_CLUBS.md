# Phase 3 · CLUBS: ♣ Lanternroot Hollows (the brief)

**One stream session (extra-high or Max), maybe in parts.** It runs in parallel with seven other streams on a frozen framework. Progress file: `progress/P3-CLUBS.md` (start at its Handoff).

## 1. Goal
Make ♣ **Lanternroot Hollows** a finished biome: a near-black cave with cyan bioluminescence and amber lanterns; the enemies are light creatures in the dark. Deliver the biome kit, its 7 enemies and its 9 number levels **2♣–10♣**, the rank-7 threat (Rising Dark, from below) and nest visuals, and the Ace sanctum's ♣ skin (a crystal grotto with a glowing pool). Every level is card-shaped, full, fun, and beatable with the base kit.

## 2. Read list (§s only)
- `CLAUDE.md`, your progress file's Handoff, this brief.
- `docs/ART_SOURCES.md` §1–§2: the user's sample packs (in `assets/source/`), which you take influence from and use; §3 is where your provenance rows go.
- DESIGN_BIBLE §0–§3, **§5, §6** (sizes, seals, setups, budgets), **§11**, **§12.1, §12.2, §12.7** (your biome, readability), **§12.6** (universal colours), **§13.1, §13.2, §13.6** (roles, your roster, the reference enemy), §16.3 (cue names).
- **`docs/BIOME_KIT.md` (all)**: the kit format, skins, hazard actors, enemy defaults, pursuit, sanctum skin.
- ARCHITECTURE §1–§4 (stack, ownership, loop, contracts), **§5** (level format, validator, preview), **§7** (layers), **§8** (art pipeline), §10–§11 (flags, tests).
- Skills, when you reach their work: `card-level-authoring`, `spade-pixel-art`, `boss-design` (for the Elite), `spade-playtest`. Palettes: `CLUBS` in `src/content/palettes.ts`.

## 3. What Phase 2 provides
- A playable framework at the `slice` tag: Nil with the full kit, the Edge, the actor API (`src/schema/actor.ts`), the objective kit (seals, exit, arenas and waves, Pip-Bearers, nests, the pursuit threat), every movement mechanic in the sim (glowbloom light-bridges and the rest), the interactables, the HUD, audio, the table and the flow.
- For you specifically: the ♣ biome kit v1, **4♣ "The Ambush"** and the **Lantern Monk**, all in the `core` pack. You take them over by registering the same ids in `clubs` (overrides are allowed for `core` ids): polish them to your final look rather than starting over.
- Fallbacks: any missing level is a graybox of the right size with N seals; any missing enemy is a role placeholder. Your cards are playable before you start (`?card=2C`).
- `src/content/roster.ts` already lists your enemy and hazard ids (placeholders get the right role and size); `tests/helpers/actor.ts` runs a brain headless for tests.
- Tools: `levels:check`, `levels:preview`, `art:build`, `art:sheet`, `remap`, `snap`.

## 4. Owned folders and port
`src/content/clubs/` · `assets/clubs/` · `tests/clubs/` · `progress/P3-CLUBS.md`. Dev port **5191** (`.claude/launch.json` entry `spade-clubs`).

## 5. Deliverables
**Biome kit** (`BiomeDef` id `C`, registered in `src/content/clubs/index.ts`):
- [ ] 47-blob tileset from your ramps (readable top edge, darker interior), backwall, the gilt frame read against it
- [ ] 3–4 parallax layers + foreground silhouettes (≈ 1.3× scroll), fogged toward your fog colour
- [ ] Edge decor, ≥ 6 prop types (the named ones plus your own), ambient particles, background life (BIOME_KIT §3)
- [ ] Light setup (darkness, light colours, pools) per BIBLE §12.2
- [ ] Skins (`BiomeDef.skins`, BIOME_KIT §2) for the framework pieces and every mechanic: glowbloom light-bridges, bounce mushrooms, lanterns (light sources), falling stalactites (a `hazard` actor), black water
- [ ] Hazard actor: falling `stalactite` (BIOME_KIT §4)
- [ ] Rank-7 threat visuals: Rising Dark, from below; nest pod; Pip-Bearer seal-carrier look

**Enemies** (one file each in `src/content/clubs/enemies/`, brain + view; sheet + glow; cues `enemy.<id>.*`):
- [ ] Glowmite (crawler, rank 2)
- [ ] Wisp (flitter, 3)
- [ ] Lantern Monk (ranged, 4; polish the core one and override `lantern-monk`)
- [ ] Prism Sentinel (5)
- [ ] Candlewarden (warden, 6)
- [ ] Quartz Hulk (brute, 8)
- [ ] Lantern Revenant (elite, 10)
- [ ] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

**Levels** (`src/content/clubs/levels/<n>C.ts`):
- [ ] 2C
- [ ] 3C
- [ ] 4C
- [ ] 5C
- [ ] 6C
- [ ] 7C
- [ ] 8C
- [ ] 9C
- [ ] 10C
- [ ] Each: `levels:check` green, preview opened, played start to finish within its target time

**Ace sanctum skin** (BIOME_KIT §7): a `sanctum-C` biome and props for a crystal grotto with a glowing pool, plus a 48×32 `fountain-basin-C` prop (BAZAAR's fountain looks both up by id).

## 6. Order of work (prove the look first, then breadth)
1. Biome kit on a graybox card: tiles, backdrops, light. Snap it; judge it against BIBLE §12.2 and the pixel-art checklist before going on.
2. **Author small to large, 2♣ → 10♣**, building each rank's newly introduced enemy just before its level (crawler → 2, flitter → 3, ranged → 4, sentinel → 5, warden → 6, threat → 7, brute → 8, nests → 9, Elite → 10). **Review each level's preview and an in-game snap before starting the next.**
3. Sanctum skin; polish pass over all nine levels (secrets, prop clusters, light).
4. Lights Out (the Revenant) and the Candlewarden's flare shrink light: use the light layer, not new sim code.

## 7. Gate
- All 9 levels pass `levels:check`; every preview and snap reviewed; each level played start to finish.
- 7 enemies with passing tests; sheets reviewed.
- `npm run typecheck`, `lint`, `test` green on `p3/clubs`; Requests list complete; final Handoff written.

## 8. Shared rules (word for word in all eight briefs)

1. **Ownership.** Edit only your stream's folders (§4 of your brief) and your progress file `progress/P3-<STREAM>.md`. UIAUDIO also edits `src/ui/**` and `src/audio/**` except the frozen contract files (ARCHITECTURE §2.2).
2. **The framework is frozen**: everything outside the stream folders, `src/schema/**` included. You may import and call it; you may not edit it. If you need a change, add a row to the **Requests** table in your progress file (what, why, priority) and work around it meanwhile (a fallback, a helper inside your own folder). Phase 4 applies requests.
3. **Reach other packs by id only** (enemy, boss, prop, cue, song, card ids). Never import another stream's files. Missing ids resolve to fallbacks, so you never wait on another stream. Your pack may override a `core` id; it may not reuse another stream's id. Prefix new sheet keys and VFX ids with your pack name.
4. **Purity.** Everything in `src/content/<pack>/` is pure TypeScript except `*.view.ts(x)` files (hard rule 2; `npm run lint` enforces it).
5. **Branch and worktree.** Work on `p3/<stream>` in your own worktree, started from the `slice` tag: `git worktree add ../Spade_v2-<stream> -b p3/<stream> slice`, then `npm ci` inside it (the desktop app may have made the worktree already: check `git branch` first). Run the dev server on your own port only: `npm run dev -- --port <port> --strictPort`. Commit locally after every task. Never push; never merge into `main` (Phase 4 merges).
6. **Progress protocol** (CLAUDE.md, the user's rule): after every task, the checks pass (`npm run typecheck`, `npm run lint`, `npm test`, `npm run levels:check`), tick the task in your progress file, rewrite its Handoff (3 KB or less, naming the exact next task), commit. On "wrap up": start nothing new, finish or roll back the current task, update the Handoff, commit, and reply with the next task.
7. **Look at what you make** (hard rule 4): open every sheet, preview and snap, and judge it against the skills' checklists. **Fun first** (DESIGN_BIBLE §1.2): simple, pretty, readable, smooth.
