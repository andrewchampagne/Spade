# Source art: the user's sample packs (raw, never edited)

The user chose these packs as SPADE's art sources (2026-12-03, replacing "bedrock io"): **take influence from them and use them**. They were unpacked here from the zips the user placed in the repo root (macOS `__MACOSX` and `.DS_Store` junk removed; nothing else changed).

| Folder | Pack | License |
|---|---|---|
| `ansimuz-legacy-collection/` | Ansimuz, *Legacy Collection* (Gothicvania, Explosions and Magic, Misc, TinyRPG, Warped) | CC0 (`Legacy Collection/public-license.pdf`) |
| `gothicvania-cemetery/` | Ansimuz, *Gothicvania Cemetery* | CC0 (`gothicvania-cemetery-files/public-license.pdf`) |
| `ansimuz-explosion-pack-1/` | Ansimuz, *Explosion Pack 1* | CC0 (`explosion pack 1/public-license.pdf`) |
| `free-pixel-effects/` | *Free Pixel Effects Pack* (Davit Masia / CodeManu) | Public domain (`README.txt`) |
| `pixel-fantasy-caves/` | *Pixel Fantasy Caves 1.0* | **No license file in the zip**: confirm its terms with the user before shipping anything made from it |

**Rules for sessions:**
- Never edit files in this folder. `npm run remap` and hand edits write new files into `assets/<pack>/`.
- Every shipped output gets a provenance row in `docs/ART_SOURCES.md` §3: source → output → changes → license.
- Imports are recoloured to SPADE's palettes and edited (or redrawn at our sizes using the pack as reference) so the game stays its own (the user: "make sure this game is its own").
- What each pack is good for: `docs/ART_SOURCES.md` §2.
