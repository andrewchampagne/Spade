/**
 * The ♠ enemies' effects: registered with the VFX registry (`src/phaser/vfx.ts`) by id, the hooks of
 * `src/phaser/enemyFx/kit.ts`: `cue.enemy.<id>.<cue>` (plays where the cue happened, `dir` toward Nil), `enemy.<id>`
 * (the death) and the brains' presentational `spades.<enemy>.<what>` ids. One module per enemy in `fx/`. Imported for
 * its side effects by `../index.view.ts`.
 */
import './fx/inkling.view.ts';
import './fx/gravedigger.view.ts';
import './fx/bell.view.ts';
import './fx/archangel.view.ts';
import './fx/wraith.view.ts';
import './fx/acolyte.view.ts';
import './fx/mourningAngel.view.ts';
import './fx/gloomTotem.view.ts';
import './fx/bellWarden.view.ts';
import './fx/scythebearer.view.ts';
import './fx/hollowReaper.view.ts';

export {};
