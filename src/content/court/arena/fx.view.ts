/**
 * The ARENAS stream's one switch for everything that might "look weird" (the user: "be ready to get rid of them").
 * `?nofx` in the URL turns the post shader and the added light layers off at once (the painted backdrops stay);
 * set a flag to false here to remove one for good. Delete `arena/` and the pack's `index.view.ts` import to remove all.
 */
export const COURT_FX = {
  /** The post pass: ripples, heat shimmer, bloom, grade, vignette (`pipeline.view.ts`). */
  shaders: true,
  /** Smooth additive lights, light shafts and the lit overlays above the darkness layer. */
  lights: true,
};

if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('nofx')) {
  COURT_FX.shaders = false;
  COURT_FX.lights = false;
}
