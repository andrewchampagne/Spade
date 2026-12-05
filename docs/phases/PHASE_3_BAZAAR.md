# Phase 3 · BAZAAR: shop, boons, reels, weapons, sanctum (the brief)

**One stream session (extra-high or Max), maybe in parts.** Progress file: `progress/P3-BAZAAR.md` (start at its Handoff).

## 1. Goal
Everything you buy, win, drink or swing that isn't the Edge: **Motley's carnival tent** (the Joker shop), its 5 wares and boon altar, the **Fool's Fortune** slot, the **Prism Reel** for holo cards, the **three other weapons** (Lantern Maul, Glasswing Darts, Ardent Rapier), all **18 icons**, and the **Ace sanctum** with its Hades-style fountain (both sips) and chest. Jester theme over Hollow Knight melancholy; mystical, quick reels.

## 2. Read list (§s only)
- `CLAUDE.md`, your Handoff, this brief.
- `docs/ART_SOURCES.md` §1–§2: the user's sample packs (in `assets/source/`), which you take influence from and use; §3 is where your provenance rows go.
- DESIGN_BIBLE §0–§3, **§4.5** (holo, Norns, Loki), **§5** (the two layouts: the shop's card frame, the sanctum's free layout), **§7** (weapons, pipeline, Prism Reel), **§8** (boons, icons), **§9** (shop), **§10** (sanctum), **§11** (economy), **§12.6** (shop palettes), §16.3 (shop, reel, sanctum cues).
- ARCHITECTURE §1–§4 (overlays, weapon hooks, faces, framework interactables in §4.3), §5, §8.
- Skills: `spade-pixel-art`, `card-level-authoring`, `platformer-feel` (weapons), `spade-playtest`.

## 3. What Phase 2 provides
- **The mechanics, in the framework:** `src/sim/shop.ts` (altar roll, eligibility, stock, buy, Fool's Fortune result drawn first, the Prism Reel result), the interactables `pedestal`, `fortune`, `fountain` (both sips), `chest`, all 13 boons wired, the wares' effects, the weapon runtime driven by `WeaponDef` + hooks, plain fallback overlays.
- **You make them look, sound and feel great:** layouts, Motley, art, icons, the reel animations, the weapons' data, hooks and art.

## 4. Owned folders and port
`src/content/bazaar/` · `assets/bazaar/` · `tests/bazaar/` · `progress/P3-BAZAAR.md`. Dev port **5197** (`spade-bazaar`).

## 5. Deliverables
**Joker shop** (`JK*`, **card layout**, as the user asked: landscape 54×38 in the gilt frame, 50×34 interior, drop-in and exit in the two corner nooks; one layout for Red, Black and Loki's Jokers):
- [ ] Tent layout per BIBLE §9.1 (drop-in, wares boardwalk, Motley's stage, boon altar + cabinet, exit flap); 3 palette variants
- [ ] Motley: an actor (`hazard` role, harmless) whose head swivels comedy/tragedy from `ctx.run.gold` vs the nearest price; barks on hit; 8–12 bark lines
- [ ] Pedestal, altar and cabinet art; the `shop.tooltip` overlay
- [ ] `fortune` overlay: 3 reels landing on the given result at 1.6 / 2.2 / 2.8 s, tease slip, fanfare or kazoo, the faces
- [ ] `prism-reel` overlay: a single mystical reel in a floating prism (≈ 2.4 s), landing on the given weapon; the old weapon shatters into card shards

**Weapons** (`WeaponDef` + hooks + `view.nilSheet` (Nil's attack clips for the weapon, matching his core sheet) + slash VFX + icons; BIBLE §7.2):
- [ ] ♣ Lantern Maul (stagger, shield break, charged slam and shockwave, air plunge)
- [ ] ♦ Glasswing Darts (3-dart fan, close flick, dart bounce)
- [ ] ♥ Ardent Rapier (4-hit chain, lunge finisher, Ardor healing)
- [ ] Tests: timings, damage, pogo ≥ base on surfaces, Ardor cap 2 per level; DPS within ±15% of the Edge (sustained, single target)

**Icons:**
- [ ] 13 boon icons (24×32, card frame, CSV rank, emblem)
- [ ] 5 ware icons (24×24 medallions)

**Ace sanctum** (`A*`, **free layout** in the sanctum bucket: grid ≤ 48×36 without the bound, 250–650 air cells; `S` the drop-in, `E` the index gate, open from the start; `levels:check` green):
- [ ] symmetric layout, god-rays, fountain centre-bottom; the layout uses biome `sanctum-<suit>` and prop `fountain-basin-<suit>` by id (fallbacks: the suit biome, a generic basin), chest on a dais
- [ ] fountain and chest art, drain animation
- [ ] cues `sanctum.fountain.gulp` (+ choir swell) and `sanctum.fountain.sip` (wimpy slurp + deflating whistle), chest open

**Faces and sound:**
- [ ] faces `A*` (by suit) and `JK*` (Red, Black, Loki)
- [ ] cues `shop.*`, `reel.*`, `weapon.{maul,darts,rapier}.*`

## 6. Order of work
1. The Joker shop end to end with Motley and the `fortune` overlay: the look proof. Snap and review.
2. Icons (they appear everywhere), then the Prism Reel.
3. The three weapons, one at a time, each played across a few graybox and real levels.
4. The Ace sanctum: make the two sips unmistakable (the user asked for the wimpy one specifically).

## 7. Gate
- `?card=JK1`, `?card=JKL1` (via `?boons=loki`), `?card=AS` and a holo card play start to finish; buying, the Fortune and both sips work.
- Weapon tests green; sheets, icons and overlays reviewed; final Handoff.

## 8. Shared rules (word for word in all eight briefs)

1. **Ownership.** Edit only your stream's folders (§4 of your brief) and your progress file `progress/P3-<STREAM>.md`. UIAUDIO also edits `src/ui/**` and `src/audio/**` except the frozen contract files (ARCHITECTURE §2.2).
2. **The framework is frozen**: everything outside the stream folders, `src/schema/**` included. You may import and call it; you may not edit it. If you need a change, add a row to the **Requests** table in your progress file (what, why, priority) and work around it meanwhile (a fallback, a helper inside your own folder). Phase 4 applies requests.
3. **Reach other packs by id only** (enemy, boss, prop, cue, song, card ids). Never import another stream's files. Missing ids resolve to fallbacks, so you never wait on another stream. Your pack may override a `core` id; it may not reuse another stream's id. Prefix new sheet keys and VFX ids with your pack name.
4. **Purity.** Everything in `src/content/<pack>/` is pure TypeScript except `*.view.ts(x)` files (hard rule 2; `npm run lint` enforces it).
5. **Branch and worktree.** Work on `p3/<stream>` in your own worktree, started from the `slice` tag: `git worktree add ../Spade_v2-<stream> -b p3/<stream> slice`, then `npm ci` inside it (the desktop app may have made the worktree already: check `git branch` first). Run the dev server on your own port only: `npm run dev -- --port <port> --strictPort`. Commit locally after every task. Never push; never merge into `main` (Phase 4 merges).
6. **Progress protocol** (CLAUDE.md, the user's rule): after every task, the checks pass (`npm run typecheck`, `npm run lint`, `npm test`, `npm run levels:check`), tick the task in your progress file, rewrite its Handoff (3 KB or less, naming the exact next task), commit. On "wrap up": start nothing new, finish or roll back the current task, update the Handoff, commit, and reply with the next task.
7. **Look at what you make** (hard rule 4): open every sheet, preview and snap, and judge it against the skills' checklists. **Fun first** (DESIGN_BIBLE §1.2): simple, pretty, readable, smooth.
