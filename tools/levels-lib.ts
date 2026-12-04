/** Shared by `levels:check` and `levels:preview`: every pack registered (core first) and every card id. */
import { readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRegistry, type Registry } from '../src/content/registry.ts';
import type { CardId, ContentPack } from '../src/schema/index.ts';
import { allSuitedCards } from '../src/sim/cards.ts';

/** Every card that can be played: 52 suited, both Jokers, RULES, the Void hand. */
export const ALL_CARDS: readonly CardId[] = [...allSuitedCards(), 'JK1', 'JK2', 'RULES', 'V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD'];

export async function loadRegistry(): Promise<Registry> {
  const packs: ContentPack[] = [];
  for (const dir of readdirSync('src/content', { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const file = `src/content/${dir.name}/index.ts`;
    if (!existsSync(file)) continue;
    const mod = (await import(pathToFileURL(file).href)) as { default: ContentPack };
    packs.push(mod.default);
  }
  return createRegistry(packs);
}
