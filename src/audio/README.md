# src/audio/

Web Audio: sfx synth, music sequencer, buses. UIAUDIO owns it in Phase 3 except the frozen API (ARCHITECTURE §9).

| File | Does |
|---|---|
| `api.ts` | The frozen `audio` handle (no-op until the engine installs) |
| `engine.ts` | One AudioContext, unlock on first gesture, cue playback, the music loop, ducking |
| `playlist.ts` | The game's music: the two recorded tracks in `assets/uiaudio/music/` looped forever with crossfades, trimmed, loudness-matched and lightly mastered live |
| `registry.ts` | Cue/song lookup with family fallback and `.ogg` overrides (frozen contract) |
| `mixer.ts` | Buses master → music, sfx, ui; peak limiter; duck ramps |
| `sfx.ts` | Plays a `CueDef` |
| `sequencer.ts`, `voices.ts`, `pattern.ts` | Look-ahead scheduler, instruments, step-string parsing (synth songs: offline renders and tests only now) |
| `dsp.ts`, `measure.ts` | Pure DSP (Karplus–Strong, pulse harmonics) and analysis (levels, seam check, WAV) |
| `offline.ts` | Offline renders for auditioning: `await import('/src/audio/offline.ts')` on the dev server |

Cues and songs are data in `src/content/core/cues.ts` and `songs.ts`. Audition in the console: `__SPADE__.play(id)`, `__SPADE__.music(id, combat?)`, `__SPADE__.cues()`.
