/**
 * Sim → UI for the interactables (P2-T08; ARCHITECTURE §4.4–§4.5): routes the level sim's `overlay`, `say` and
 * `toast` events to the store (an overlay pauses the level until it closes: Fool's Fortune, a tablet), and keeps
 * the `shop.tooltip` overlay in step with the pedestal Nil faces. The sim never touches the UI; this is the bridge.
 */
import type { SimEvent } from '../schema/index.ts';
import type { LevelSim } from '../sim/level/sim.ts';
import type { ShopTooltipData } from '../ui/registry.ts';
import { floater, store, toast, type FloaterKind } from '../ui/store.ts';

const TS = 16;
/** The shop tooltip's bottom edge, in px above the pedestal cell's top: clear of the bobbing F cap and Nil's head. */
const TIP_LIFT = 27;
/** Overlays a sim event may open (each pauses the level until it closes). */
const PAUSING: ReadonlySet<string> = new Set(['fortune', 'tablet']);

export class InteractUi {
  private pausedFor: string | null = null;
  private tipKey = '';

  /**
   * Every tick, before the sim steps (also while paused): ends our pause, syncs the tooltip. `cam` is the camera
   * scroll (px): the tooltip is anchored above the pedestal on screen, clear of the F cap and Nil.
   */
  sync(sim: LevelSim | null, active: boolean, cam?: { readonly x: number; readonly y: number }): void {
    const cur = store.overlay.value;
    if (this.pausedFor && cur?.id !== this.pausedFor) {
      this.pausedFor = null;
      if (!cur) store.paused.value = false;
    }
    const info = active && sim && !store.paused.value ? sim.interactions.tooltip() : null;
    const p = info && cam ? sim?.interactions.prompt() : null;
    // The F cap floats 12–23 px over the pedestal's cell and Nil's frame reaches 24 px over it (mechanicsView, NIL).
    const tip: ShopTooltipData | null = info && p && cam
      ? { ...info, at: { x: Math.round(p.x * TS - cam.x), top: Math.round(p.y * TS - cam.y) - TIP_LIFT, bottom: Math.round((p.y + 1) * TS - cam.y) + 3 } }
      : info;
    if (tip) {
      const key = JSON.stringify(tip);
      if (!cur || (cur.id === 'shop.tooltip' && key !== this.tipKey)) {
        store.overlay.value = { id: 'shop.tooltip', data: tip };
        this.tipKey = key;
      }
    } else if (this.tipKey) {
      if (cur?.id === 'shop.tooltip') store.overlay.value = null;
      this.tipKey = '';
    }
  }

  /** The sim's UI events after a step; `cam` is the camera scroll (px) for floaters. */
  route(events: readonly SimEvent[], cam: { readonly x: number; readonly y: number }): void {
    for (const e of events) {
      if (e.kind === 'overlay') {
        store.overlay.value = e.data === undefined ? { id: e.id } : { id: e.id, data: e.data };
        this.tipKey = '';
        if (PAUSING.has(e.id)) {
          store.paused.value = true;
          this.pausedFor = e.id;
        }
      } else if (e.kind === 'say') {
        const kind: FloaterKind = e.tone ?? 'heal';
        floater(kind, e.text, e.x * TS - cam.x, e.y * TS - cam.y, 1100);
      } else if (e.kind === 'toast') toast(e.text);
    }
  }

  /** A level ends or restarts: drop the tooltip and our pause. */
  reset(): void {
    if (store.overlay.value?.id === 'shop.tooltip' || (this.pausedFor && store.overlay.value?.id === this.pausedFor)) store.overlay.value = null;
    if (this.pausedFor) store.paused.value = false;
    this.pausedFor = null;
    this.tipKey = '';
  }
}
