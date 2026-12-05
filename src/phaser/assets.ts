/**
 * Atlases (ARCHITECTURE §8.2): every `assets/<pack>/atlas/<sheet>.json` and its PNG, found with `import.meta.glob`
 * (as URLs) and added to Phaser's texture manager at boot. Keys are the file names (globally unique); there is no
 * per-pack registration. Built by `npm run art:build`.
 */
import type Phaser from 'phaser';

const jsons = import.meta.glob('../../assets/*/atlas/*.json', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const pngs = import.meta.glob('../../assets/*/atlas/*.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

export interface AtlasEntry {
  readonly key: string;
  readonly json: string;
  readonly png: string;
}

export const ATLASES: readonly AtlasEntry[] = Object.entries(jsons).flatMap(([path, json]) => {
  const png = pngs[path.replace(/\.json$/, '.png')];
  const key = path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, '');
  return png ? [{ key, json, png }] : [];
});

function image(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`atlas image failed: ${url}`));
    img.src = url;
  });
}

/** Loads every atlas not loaded yet; returns the keys added. Failures are logged, never fatal (placeholders stand in). */
export async function loadAtlases(textures: Phaser.Textures.TextureManager): Promise<string[]> {
  const added: string[] = [];
  await Promise.all(
    ATLASES.map(async (a) => {
      if (textures.exists(a.key)) return;
      try {
        const [data, img] = await Promise.all([fetch(a.json).then((r) => r.json() as Promise<object>), image(a.png)]);
        textures.addAtlas(a.key, img, data);
        added.push(a.key);
      } catch (e) {
        console.error(`[assets] ${a.key}:`, e);
      }
    }),
  );
  return added.sort();
}
