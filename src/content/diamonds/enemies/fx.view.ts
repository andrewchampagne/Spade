/**
 * The ♦ enemies' effects (P3-DI-T26; the user, 2026-12-07: match the CLUBS upgrade, "more cool particles on attacks"):
 * registered with the VFX registry (`src/phaser/vfx.ts`) by id, the hooks of `src/phaser/enemyFx/kit.ts`:
 * `cue.enemy.<id>.<cue>` (plays where the cue happened, `dir` toward Nil), `enemy.<id>` (the death) and the brains'
 * presentational `diamonds.<enemy>.<what>` ids. One module per enemy in `fx/`, over `fx/kit.view.ts`. Imported for
 * its side effects by `../index.view.ts`.
 */
import './fx/pendulum.view.ts';
import './fx/archer.view.ts';
import './fx/hawk.view.ts';
import './fx/squire.view.ts';
import './fx/shieldbearer.view.ts';
import './fx/lancer.view.ts';
import './fx/knightErrant.view.ts';
import './fx/ballista.view.ts';
import './fx/brigand.view.ts';

export {};
