/**
 * The HUD layer and the overlay host (ARCHITECTURE §4.4–§4.5), mounted by the root:
 * `HudLayer` draws the `hud` overlay while `store.hud` is set, plus the banner, toasts and floaters;
 * `OverlayHost` draws the one open overlay (`store.overlay`) from the registry.
 */
import type { FunctionComponent } from 'preact';
import { useRef } from 'preact/hooks';
import { Banner, CrispDefs, Floater, Toast } from './kit.tsx';
import { overlays } from './overlays.ts';
import type { OverlayProps } from './registry.ts';
import { actions, store } from './store.ts';

type Loose = FunctionComponent<OverlayProps<unknown>>;

const close = (): void => actions.closeOverlay();

/** Flow states on the table: a banner raised in one sits higher, clear of the deck (P2-T16.0). */
const TABLE_FLOWS: ReadonlySet<string> = new Set([
  'TABLE_IDLE', 'SHUFFLING', 'SQUARED', 'AWAIT_FIRST_DRAW', 'REVEAL', 'PRISM_REEL', 'PULL_OUT', 'DISCARD', 'AUTO_REVEAL',
  'VOID_TRANSITION', 'VOID_REVEAL',
]);

export function HudLayer() {
  const hud = store.hud.value;
  const HudC = overlays.get('hud') as unknown as Loose | null;
  const banner = store.banner.value;
  // Placed once per banner, from the flow it was raised in: a reveal title keeps its place through the dive.
  const placed = useRef({ id: -1, table: false });
  if (banner && placed.current.id !== banner.id) placed.current = { id: banner.id, table: TABLE_FLOWS.has(store.flow.value) };
  const reduced = store.settings.value.reducedMotion;
  return (
    <div class={`ui-layer ${reduced ? 'reduced-motion' : ''}`}>
      <CrispDefs />
      {hud && HudC ? <HudC close={close} /> : null}
      {banner ? (
        <div class={`ui-banner ${placed.current.table ? 'table' : ''}`} key={banner.id}>
          <Banner text={banner.text} {...(banner.sub ? { sub: banner.sub } : {})} />
        </div>
      ) : null}
      <div class="ui-toasts">
        {store.toasts.value.map((t) => (
          <Toast key={t.id} text={t.text} />
        ))}
      </div>
      <div class="ui-floaters">
        {store.floaters.value.map((f) => (
          <Floater key={f.id} text={f.text} kind={f.kind} x={f.x} y={f.y} />
        ))}
      </div>
    </div>
  );
}

export function OverlayHost() {
  const o = store.overlay.value;
  if (!o) return null;
  const C = overlays.get(o.id) as unknown as Loose | null;
  if (!C) return null;
  const reduced = store.settings.value.reducedMotion;
  return (
    <div class={`ui-layer ${reduced ? 'reduced-motion' : ''}`} key={o.id}>
      <C data={o.data} close={close} />
    </div>
  );
}
