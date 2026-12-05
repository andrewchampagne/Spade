# Phase 3 · VOID: the Void hand and the God of Spades (the brief)

**One stream session (extra-high or Max), maybe in parts.** Progress file: `progress/P3-VOID.md` (start at its Handoff).

## 1. Goal
The run's finale. After the 54th card the table dissolves into a violet starfield and the Dealer deals a **4-card Void hand**: the Void Bishop, the Void Cultist and the Void Horror in a hidden random order, then **the God of Spades**. Each Void boss has a modest bar and 2 phases; the God has 3. Deliver the table sequences, the Void biome kit, the four fights, their faces and the God's defeat moment.

## 2. Read list (§s only)
- `CLAUDE.md`, your Handoff, this brief.
- `docs/ART_SOURCES.md` §1–§2: the user's sample packs (in `assets/source/`), which you take influence from and use; §3 is where your provenance rows go.
- DESIGN_BIBLE §0–§3, **§4.6**, **§5** (the card layout), **§7.1**, **§8.2** (Ra on Void, Excommunicate), **§12.6** (Void palette), §12.7, **§14.2** (the state machine), **§15** (all), §16, §17.2.
- ARCHITECTURE §1–§4 (seams: table sequences, faces, VFX), §5, §6 (transition), §8.
- Skills: `boss-design`, `spade-pixel-art`, `card-table-physics` (for the sequences), `spade-playtest`.

## 3. What Phase 2 provides
- The flow states `VOID_TRANSITION`, `VOID_REVEAL`, `VICTORY`; a stub Void deal; graybox Void and God arenas with the test boss (`?void=bishop`, `?god`).
- `TableSequenceApi` (`src/schema/pack.ts`): `dissolveRoom`, `dealer`, `deal`, `flip`, `cue`, `wait`, and `scene` for custom three.js effects in a `*.view.ts`.
- The boss state machine with `choose()` (The Deal), `ctx.flipGravity` (The Flip), `ctx.setTile` (The Last Hand's shrinking arena), `ctx.spawn` by id (suit enemies for The Deal: placeholders until the suit streams merge), `ctx.run` (owned boons for Excommunicate).

## 4. Owned folders and port
`src/content/void/` · `assets/void/` · `tests/void/` · `progress/P3-VOID.md`. Dev port **5196** (`spade-void`).

## 5. Deliverables
- [ ] Table sequences `void.deal` (dissolve, the Dealer rises, 4 cards fanned) and `god.reveal` (ViewPack.sequences)
- [ ] Void biome kit (`BiomeDef` `void`, in the `docs/BIOME_KIT.md` format): black cards edged in gold, violet void-fire, floating card debris, starfield parallax, light
- [ ] Arenas `V-BISHOP`, `V-CULTIST`, `V-HORROR`, `GOD` (**card layout**, as the user asked: landscape 70×50 in the gilt frame, 66×46 interiors, drop-in and exit in the two corner nooks; `S`/`E` are errors here)
- [ ] **Void Bishop**: censer smoke, Litany rings with gaps, Pillars of Judgment, Excommunicate; phase 2 healing choir wisps
- [ ] **Void Cultist**: candle blinks, dagger fan, Tether, Ritual (interrupt with 60 damage); phase 2 doubled blinks and a Ritual every cycle
- [ ] **Void Horror**: background colossus, 3 eye stalks with shared HP open in windows, tentacles from ink cracks, gaze beam with rising pillars; phase 2 doubled tentacles, two-way beam
- [ ] **God of Spades**: The Deal (his 39-card deck, suit → attack, rank → scale), The Flip (gravity every 12 s, 1.5 s warning, spade blades), The Last Hand (5 platforms, the weak-point hand, the Ace of Spades sweep with one safe platform); the wide 220×7 bar with notches
- [ ] The God's defeat: his deck shatters, then the flow's "THE DEALER FALLS" (the credits overlay is UIAUDIO's)
- [ ] Faces `V-BISHOP`, `V-CULTIST`, `V-HORROR`, `GOD`; cues `boss.<id>.*`
- [ ] Tests: every attack ≥ 54-tick windup with a glint; phases at their fractions; Void HP fixed (no tier); Ra deals 20%; The Deal's draws seeded and telegraphed 0.8 s

## 6. Order of work
1. The Void kit and `void.deal`: the transition must feel like the payoff of 54 cards. Snap and review.
2. The Bishop end to end (the look and fairness proof), then the Cultist, then the Horror.
3. The God phase by phase: The Deal, The Flip, The Last Hand, then the defeat.
4. Tune fight lengths (BIBLE §11.2) with a late-run kit (`?boons=…`) and with the base kit.

## 7. Gate
- `?void=bishop|cultist|horror` and `?god` play start to finish; a debug run from the 54th discard through the hand to victory works.
- Tests green; sheets, faces and snaps reviewed; final Handoff.

## 8. Shared rules (word for word in all eight briefs)

1. **Ownership.** Edit only your stream's folders (§4 of your brief) and your progress file `progress/P3-<STREAM>.md`. UIAUDIO also edits `src/ui/**` and `src/audio/**` except the frozen contract files (ARCHITECTURE §2.2).
2. **The framework is frozen**: everything outside the stream folders, `src/schema/**` included. You may import and call it; you may not edit it. If you need a change, add a row to the **Requests** table in your progress file (what, why, priority) and work around it meanwhile (a fallback, a helper inside your own folder). Phase 4 applies requests.
3. **Reach other packs by id only** (enemy, boss, prop, cue, song, card ids). Never import another stream's files. Missing ids resolve to fallbacks, so you never wait on another stream. Your pack may override a `core` id; it may not reuse another stream's id. Prefix new sheet keys and VFX ids with your pack name.
4. **Purity.** Everything in `src/content/<pack>/` is pure TypeScript except `*.view.ts(x)` files (hard rule 2; `npm run lint` enforces it).
5. **Branch and worktree.** Work on `p3/<stream>` in your own worktree, started from the `slice` tag: `git worktree add ../Spade_v2-<stream> -b p3/<stream> slice`, then `npm ci` inside it (the desktop app may have made the worktree already: check `git branch` first). Run the dev server on your own port only: `npm run dev -- --port <port> --strictPort`. Commit locally after every task. Never push; never merge into `main` (Phase 4 merges).
6. **Progress protocol** (CLAUDE.md, the user's rule): after every task, the checks pass (`npm run typecheck`, `npm run lint`, `npm test`, `npm run levels:check`), tick the task in your progress file, rewrite its Handoff (3 KB or less, naming the exact next task), commit. On "wrap up": start nothing new, finish or roll back the current task, update the Handoff, commit, and reply with the next task.
7. **Look at what you make** (hard rule 4): open every sheet, preview and snap, and judge it against the skills' checklists. **Fun first** (DESIGN_BIBLE §1.2): simple, pretty, readable, smooth.
