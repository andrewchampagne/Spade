/**
 * 2♠ "The Mourners' Causeway" (P3-SP-T06). Shape: gallery, the funeral road west to east along one cloud bank under
 * the open, overcast sky. Grid 48×19 (small bucket). The rank-2 setup (DESIGN_BIBLE §6.1, Pilgrim's Path): the
 * dissolving cloud (`-`: fades 0.8 s after Nil first stands on it, gone 3 s, reforms when clear; `biome.ts`), first
 * safely, then once with mild stakes.
 *
 * Beats: drop onto the hill → the causeway (10 flat tiles): seal 1 and the first crawler, room to back off a
 * Gravedigger's slam and come back in its punish → seven puffs over a 3-deep cloud dip (stop on them and you drop
 * into the dip: a jump back out, nothing can hurt there) → the bier mid-causeway: seal 2 between two candle clusters,
 * a crawler → five puffs over the ink mire (a fall costs a heart and a respawn on the bank) → the far bank: a crawler,
 * candles, the index gate. No foe stands within its reach of a landing, and every fight floor is flat (walkers never
 * climb a step). Cloud hangs from the storm ceiling (lumps, and the pendant whose canopy holds the bier's bell: strike
 * it and it tolls), all above row 3, clear of a jump's apex. Secret: the dip's east wall is cracked (`%`): a cache
 * under the bier, a votive and an urn.
 *
 * Threat (§6.1, budget 4): three crawler slots (the Inkling 1 or the Gravedigger 1.5: mean 3.75, 3–4.5 per roll),
 * one per floor. Every enemy is a mob slot.
 */
import type { LevelDef } from '../../../schema/index.ts';

const LEVEL: LevelDef = {
  id: '2S',
  name: "The Mourners' Causeway",
  shape: 'gallery',
  grid: [
    ':::::::######:::::######:::##::::::#########::::', //  0 open sky over the Firmament
    '::::::::####:::::::####::::##:::::::#######:::::', //  1
    ':::::::::##::::::::::::::::##:::::::::###:::::::', //  2
    ':::::::::::::::::::::::::######:::::::::::::::::', //  3
    '##::::::::::::::::::::::########::::::::::::::::', //  4
    '##:::::::::::::::::::::::::b::::::::::::::::::::', //  5
    '##S:::::::::::::::::::::::::::::::::::::::::::::', //  6 'S': Nil drops onto the hill
    '##::::::::::::::::::::::::::::::::::::::::::::::', //  7
    '###:l:::::::::::::::::::::::::::::::::::::::::::', //  8 a mourning candle on the hill
    '######::::::::::::::::::::::::::::::::::::::::::', //  9
    '#######:::P::c:::::::::::lPl:c::::::::::::c:l:E:', // 10 causeway: seal 1, a crawler | the bier: seal 2 between candles, a crawler | far bank: a crawler, candles, 'E'
    '#################-------#########-----##########', // 11 dissolving puffs over the dip (x 17-23) | over the ink mire (x 33-37)
    '#################:::::::%...#####~~~~~##########', // 12
    '#################:::::::%l.u#####~~~~~##########', // 13 the dip floor | the cache behind '%': a votive, an urn | the mire
    '################################################', // 14
    '################################################', // 15
    '################################################', // 16
    '################################################', // 17
    '################################################', // 18
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    l: 'lantern',
    u: 'urn',
    b: { id: 'bell', props: { ceiling: true, hang: 1 } },
  },
  notes:
    "Shape: gallery, open under the overcast sky. Landmark: the abandoned funeral bier mid-causeway under a bronze " +
    'bell hung from a cloud pendant, seal 2 laid on the bier between two clusters of mourning candles. Signature feature: dissolving clouds, first seven puffs over a 3-deep ' +
    'cloud dip (stop and you drop in: a jump back out), then five over the ink mire (a fall costs a heart). Route: S → ' +
    'the causeway, seal 1, a crawler → the dip puffs → the bier, seal 2, a crawler → the mire puffs → the far bank, a ' +
    "crawler → the index gate. Secret: % in the dip's east wall (a votive and an urn). Target 20–40 s.",
};

export default LEVEL;
