---
name: spade-playtest
description: How to run, drive, screenshot and judge SPADE v2 — the commands, dev ports, URL flags, window.__SPADE__, the snap tool and Playwright smoke, what to look at in the table, levels, combat and bosses, and the fun-first playtest checklist. Use when you need to see or verify the game running, take screenshots, debug a level, or report a playtest.
---

# SPADE playtest

A green test is not a playtest. **Run it, look at it, play it** (hard rule 4), and judge it against "fun, simple, pretty, smooth" (BIBLE §1.2). BIBLE = `DESIGN_BIBLE.md`, ARCH = `ARCHITECTURE.md`.

## Commands
- Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run levels:check`.
- Dev server: `npm run dev` (port **5190**; a stream uses its own, ARCH §12) or the `.claude/launch.json` entry (`spade`, `spade-clubs` …) through the preview tools. Never stop 5173 (the user's demo) or 5180 (v1).
- E2E smoke: `npm run e2e` (set `SPADE_PORT` to your port; reuses a server already on it).
- Snap: `npm run snap -- "http://127.0.0.1:5190/?card=4C&seed=1" artifacts/snap-4C.png [--size 1280x720] [--wait ms] [--eval "<js>"]`, then **open the PNG**. It waits for `__SPADE__.ready`, settles (500 ms), runs each eval, shoots; `"?card=4C"` alone means `127.0.0.1:$SPADE_PORT`. Exit 1 = a page error.
- Previews: `npm run levels:preview <id> [--seed n]` (try 2–3 seeds: mob spawns roll; `?seed=n` replays one in game), `npm run art:sheet <sheet>`, `npm run palette:sheet`.

## Flags (ARCH §10)
`?card=4C` · `?seed=N` · `?skipShuffle` · `?fresh` · `?boons=iris,fujin` · `?weapon=maul` · `?hearts=` `?gold=` `?tier=1..3` · `?void=bishop` · `?god` · `?hitboxes` · `?overview` · `?save=local` · `?debug`.

Console (`window.__SPADE__`): `state()`, `clearLevel()`, `giveBoon(id)`, `setWeapon(id)`, `teleport(x, y)`, `god(on)`, `gold(n)`, `hearts(n)`, `killAll()`, `goto(cardId)`, `seed()`.

## What to look at
**Table:** feels like the demo (riffle, wash, gather, draw-flip); pixel-crisp at 640×360 with the Bayer post; candle flicker; no Altar or Wardrobe; RULES floats on with `?fresh`; dive and pull-out smooth, no pop at the dissolve.

**Level look:** reads as its card's place: its shape, landmark and signature feature; the suit's biome and creatures; N seals spread; the index gate (the corner index carved as a doorway) visible or signposted; the shop, Void, God and RULES in the gilt frame; the miniature on the face matches; full, carved, not floaty; biome mood right (♣ near-black with cyan and amber, ♠ pale with ink-black enemies, ♦ maroon and steel, ♥ sunset to violet); enemies pop off the background; no mixels; foreground never hides threats.

**Feel:** jumps crisp (coyote, buffer, corner correction), attacks buffered, pogo bouncy, hit-stop and shake land, hazards cost a heart and respawn close, no stuck spots. The last seal is a moment; the exit is obvious.

**Combat and bosses:** every attack telegraphed (glint + sound, ≥ 0.45 s); punish windows exist; deaths feel fair; fight lengths near the BIBLE targets.

**UI and audio:** HUD readable at 1×, nothing overlaps; fonts crisp; sounds on every action; music layers fade.

**Performance:** 60 fps at 1080p; watch for hitches on level start, the dissolve and big VFX.

## Reporting
Write findings as short rows in your progress file: what, where (card, URL), severity, the snap path. Put bugs in the Known bugs table. Don't paste long logs.

## Checklist
- [ ] Checks green (`typecheck`, `lint`, `test`, `levels:check`)
- [ ] Ran it on my own port; nothing else's port touched
- [ ] Took snaps of what I changed and opened every one
- [ ] Played it with the base kit and with boons; tried to break it
- [ ] Telegraphs readable; hits feel punchy; no unfair damage
- [ ] Looks simple, pretty and readable at 1×; 60 fps
- [ ] Findings recorded (progress file / Known bugs)
