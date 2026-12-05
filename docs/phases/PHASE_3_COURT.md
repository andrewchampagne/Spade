# Phase 3 · COURT: the twelve court minibosses (the brief)

**One stream session (extra-high or Max), maybe in parts.** Progress file: `progress/P3-COURT.md` (start at its Handoff).

## 1. Goal
Every Jack, Queen and King is a miniboss fight on its card: **the face sets the mechanic, the suit adds its look, an arena hazard and one twist** (the user: "introducing every biome to every face"). Deliver the Knave, Matriarch and Sovereign brains, their 3 free-form arena layouts (`J*`, `Q*`, `K*`), the 12 suit variants (art + signature), and the 12 card-face portraits. Minibosses are a little weaker than the Void bosses, dramatic and fair.

## 2. Read list (§s only)
- `CLAUDE.md`, your Handoff, this brief.
- `docs/ART_SOURCES.md` §1–§2: the user's sample packs (in `assets/source/`), which you take influence from and use; §3 is where your provenance rows go.
- DESIGN_BIBLE §0–§3, **§5** (free layout, the court bucket, `S`/`E`, the index gate), **§7.1**, **§12** (the four suits' moods and palettes; §12.7), **§13.1** (minion roles, mob slots), **§14** (all), §11.2 (fight lengths), §16 (cue names), §17.2 (boss bar).
- ARCHITECTURE §1–§4 (seams: faces, VFX), §5 (level format), §8.
- Skills: `boss-design`, `spade-pixel-art`, `card-level-authoring`, `spade-playtest`.

## 3. What Phase 2 provides
- The shared boss state machine, `BossDef`/`BossBrain` (`src/schema/boss.ts`), the modest boss bar, title cards, defeat shatter, the test boss as fallback.
- `ctx.setTile` (thorn vines, dissolving floors), `ctx.spawn` for minions by id (suit crawlers, `longbow-archer`, `squire`, `harpy`, `wraith`: placeholders until the suit streams merge), the suit biome kits by id (`C`, `S`, `D`, `H`; graybox until merged).
- Every court card already plays a free graybox arena with the test boss (`?card=JC`).
- `levels:check` (court bucket, `S`/`E`, mob roles) and `levels:preview <id> --seed n`.

## 4. Owned folders and port
`src/content/court/` · `assets/court/` · `tests/court/` · `progress/P3-COURT.md`. Dev port **5195** (`spade-court`).

## 5. Deliverables
**Arenas** (free layout, the user's 2026-12-04 change: any shape that serves the fight, in the **court bucket**: grid ≤ 80×48 without the bound, 700–1400 air cells; one layout per face. `S` the drop-in and a short antechamber, an open arena ≈ 40×18 as a camera room, `E` the **index gate**, sealed until the court falls. The boss stays fixed (placed by id, or the framework spawns it on the arena floor); any adds you place may be `mob` slots (role-picked from the suit's roster by the run seed); a `shape` tag is optional):
- [ ] `J*` the Knave's hall
- [ ] `Q*` the Matriarch's court
- [ ] `K*` the Sovereign's throne room
- [ ] Each reskins by suit (biome tileset by id) and places its suit hazard (BIBLE §14.6); `levels:check` green; previews opened (3 seeds if adds roll)

**Brains** (`src/content/court/bosses/`):
- One `BossDef` per face (`knave`, `matriarch`, `sovereign`) with four `variants` whose ids come from `COURT_VARIANTS` in `src/content/roster.ts` (`src/schema/boss.ts`)
- [ ] Knave: Lunge, Feint (card-daggers), phase-2 Afterimages (BIBLE §14.3)
- [ ] Matriarch: 3 Wards and immunity, stun window, reform timing per cycle, bullet fan, denial zones, crawler summons (§14.4)
- [ ] Sovereign: Ground Slam, Overhead Cleave, Royal Decree, armoured front, pogo-able crown ×1.5, phase-2 arena change (§14.5)

**The twelve variants** (BIBLE §14.6), each a `BossVariant` with its sheet and `signature`:
- [ ] J♣ Lamplit Knave · Q♣ Queen of Lanterns · K♣ King Beneath
- [ ] J♠ Pale Knave · Q♠ Queen of Mourning · K♠ King of the Pale Throne
- [ ] J♦ Crimson Knave · Q♦ Queen of Thorns · K♦ Iron Oak King
- [ ] J♥ Ember Knave · Q♥ Queen of Skies · K♥ Summit King

**Faces and sound:**
- [ ] 12 card-face portraits (126×176, `ViewPack.faces` for `J*`, `Q*`, `K*` painting per suit)
- [ ] Cues `boss.<face>.*` (tells, impacts, roar, defeat), with per-variant overrides `boss.<variant>.*` where a twist needs its own sound
- [ ] Unit tests per kit: windups ≥ 54 ticks with glints, no repeats, phase thresholds, the Matriarch's immunity, the Sovereign's front block; fight length measured with the base kit at tiers 1 and 3

## 6. Order of work
1. **The Knave on ♣ end to end** (arena `J*`, brain, Lamplit art, face, cues): the look and fairness proof. Snap the title card and a mid-fight frame; review.
2. The Matriarch on ♣, then the Sovereign on ♣.
3. The other three suits face by face: art (one base rig per face, recoloured to the suit's palette and then edited so each reads as its own), hazard, signature.
4. Tune: lengthen idles and recoveries before raising HP (the demo's bot beat its Knave in 16 s).

## 7. Gate
- All 12 courts play start to finish on their cards (`?card=JC` … `?card=KH`) with the base kit; fight lengths within BIBLE §11.2.
- The 3 arenas pass `levels:check`; tests green; faces, sheets and previews reviewed; final Handoff.

## 8. Shared rules (word for word in all eight briefs)

1. **Ownership.** Edit only your stream's folders (§4 of your brief) and your progress file `progress/P3-<STREAM>.md`. UIAUDIO also edits `src/ui/**` and `src/audio/**` except the frozen contract files (ARCHITECTURE §2.2).
2. **The framework is frozen**: everything outside the stream folders, `src/schema/**` included. You may import and call it; you may not edit it. If you need a change, add a row to the **Requests** table in your progress file (what, why, priority) and work around it meanwhile (a fallback, a helper inside your own folder). Phase 4 applies requests.
3. **Reach other packs by id only** (enemy, boss, prop, cue, song, card ids). Never import another stream's files. Missing ids resolve to fallbacks, so you never wait on another stream. Your pack may override a `core` id; it may not reuse another stream's id. Prefix new sheet keys and VFX ids with your pack name.
4. **Purity.** Everything in `src/content/<pack>/` is pure TypeScript except `*.view.ts(x)` files (hard rule 2; `npm run lint` enforces it).
5. **Branch and worktree.** Work on `p3/<stream>` in your own worktree, started from the `slice` tag: `git worktree add ../Spade_v2-<stream> -b p3/<stream> slice`, then `npm ci` inside it (the desktop app may have made the worktree already: check `git branch` first). Run the dev server on your own port only: `npm run dev -- --port <port> --strictPort`. Commit locally after every task. Never push; never merge into `main` (Phase 4 merges).
6. **Progress protocol** (CLAUDE.md, the user's rule): after every task, the checks pass (`npm run typecheck`, `npm run lint`, `npm test`, `npm run levels:check`), tick the task in your progress file, rewrite its Handoff (3 KB or less, naming the exact next task), commit. On "wrap up": start nothing new, finish or roll back the current task, update the Handoff, commit, and reply with the next task.
7. **Look at what you make** (hard rule 4): open every sheet, preview and snap, and judge it against the skills' checklists. **Fun first** (DESIGN_BIBLE §1.2): simple, pretty, readable, smooth.
