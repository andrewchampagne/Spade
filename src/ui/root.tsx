/**
 * The Preact root (ARCHITECTURE §4.4): a 640×360 CSS-px div scaled by `transform: scale(s)` with the
 * integer scale, so fonts render at native size and scale crisply. Components read `store` only.
 * P2-T13 grows the HUD, overlays and screens; P2-T01 ships the table caption and the debug overlay.
 */
import { render } from 'preact';
import './app.css';
import { store } from './store.ts';
import { TablePrompt } from './TablePrompt.tsx';

function DebugOverlay() {
  const d = store.debug.value;
  if (!d) return null;
  return (
    <div class="debug">
      <div>tick {d.tick}</div>
      <div>
        {d.tps} tps · {d.fps} fps
      </div>
      <div>
        {d.mode} · {store.flow.value} · ×{d.scale}
      </div>
      {d.note ? <div>{d.note}</div> : null}
    </div>
  );
}

function App() {
  return (
    <>
      <TablePrompt />
      <DebugOverlay />
    </>
  );
}

export function mountUi(root: HTMLElement): void {
  render(<App />, root);
}

/** Applies the integer scale to the UI root (the stage itself is sized by the scaler). */
export function scaleUi(root: HTMLElement, scale: number): void {
  root.style.transform = `scale(${scale})`;
}
