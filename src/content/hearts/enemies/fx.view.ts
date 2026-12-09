/**
 * The ♥ beasts' effects: registered with the VFX registry (`src/phaser/vfx.ts`) by id, on the hooks of
 * `src/phaser/enemyFx/kit.ts`: `cue.enemy.<id>.<cue>` (plays where the cue happened, `dir` toward Nil), `enemy.<id>`
 * (the death) and the brains' presentational `hearts.<enemy>.<what>` ids. One module per beast in `fx/`, over
 * `fx/kit.view.ts`. Imported for its side effects by `../index.view.ts`.
 */
import './fx/cinderback.view.ts';
import './fx/duskwolf.view.ts';
import './fx/hornowl.view.ts';
import './fx/tuskboar.view.ts';

export {};
