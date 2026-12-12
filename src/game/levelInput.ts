/**
 * Device actions → the sim's `PlayerInput` (DESIGN_BIBLE §2.2), once per tick. Glue: reads the input
 * snapshot and the camera (for Zeus's cursor aim, in tiles).
 */
import type { InputSnapshot } from '../core/input.ts';
import type { PlayerInput } from '../sim/platformer/controller.ts';

const TILE = 16;

export function toPlayerInput(snap: InputSnapshot, cameraX: number, cameraY: number): PlayerInput {
  const a = snap.actions;
  return {
    left: a.left.held,
    right: a.right.held,
    up: a.up.held,
    upPressed: a.up.pressed,
    down: a.down.held,
    jumpPressed: a.jump.pressed,
    jumpHeld: a.jump.held,
    attackPressed: a.attack.pressed,
    attackHeld: a.attack.held,
    dashPressed: a.dash.pressed,
    interactPressed: a.interact.pressed,
    abilityQ: a.abilityQ.pressed,
    abilityE: a.abilityE.pressed,
    abilityR: a.abilityR.pressed,
    special: a.special.pressed,
    specialHeld: a.special.held,
    unleash: a.unleash.pressed,
    potion: a.potion.pressed ? 1 : 0,
    aimX: (cameraX + snap.pointerX) / TILE,
    aimY: (cameraY + snap.pointerY) / TILE,
  };
}
