# src/ui/

Preact overlay: prompts, HUD, boss bar, panels, pause, summary. UIAUDIO owns it in Phase 3 except the frozen contract files (ARCHITECTURE §2): `store.ts` (signals, actions, notify helpers) and `registry.ts` (overlay ids and data shapes).

- `root.tsx` mounts the layers; `layer.tsx` draws the HUD layer and the open overlay; `overlays.ts` builds the registry (plain fallbacks + view packs).
- `kit.tsx` the UI kit; `icons.ts` the pixel icons (grids); `hud.tsx` the plain HUD; `plain.tsx` the other plain overlays.
- Pixel rules: whole grid px only; text in `.f-caps` / `.f-title` / `.f-body` (the `#px-crisp` filter keeps glyphs hard); nothing translucent inside a filtered text element.
