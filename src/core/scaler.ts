/**
 * The one pixel grid (hard rule 3): 640×360, scaled by whole numbers only, centred on an ink letterbox.
 * ×2 at 720p, ×3 at 1080p, ×4 at 1440p, ×6 at 4K. Below 640×360 it shrinks to fit (the only non-integer case).
 */
export const GRID_W = 640;
export const GRID_H = 360;

/** The largest whole-number scale that fits the viewport (at least 1 unless the viewport is tiny). */
export function integerScale(viewW: number, viewH: number): number {
  const fit = Math.min(viewW / GRID_W, viewH / GRID_H);
  return fit >= 1 ? Math.floor(fit) : fit;
}

/** Sizes the stage element to GRID × scale and keeps it sized on resize. Returns a disposer. */
export function attachScaler(stage: HTMLElement, onScale?: (scale: number) => void): () => void {
  const apply = (): void => {
    const s = integerScale(window.innerWidth, window.innerHeight);
    stage.style.width = `${GRID_W * s}px`;
    stage.style.height = `${GRID_H * s}px`;
    onScale?.(s);
  };
  apply();
  window.addEventListener('resize', apply);
  return () => window.removeEventListener('resize', apply);
}
