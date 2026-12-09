/**
 * 6♠ "The Drifting Graves" (P3-SP-T13). Shape: islands, the sky cemetery: three flat-topped cloud islands over the
 * cloud sea. Grid 72×26 (medium bucket). The rank-6 setup (DESIGN_BIBLE §6.1, The Hunt): 3 of the 6 seals ride on
 * fleeing Pip-Bearers (crawler slots, `bearer: true`); kill one and its seal drops. Introduces the warden (the Bell
 * Warden). Combat first (the user, 2026-12-08): two flat roads, the islands above and the cloud sea below, joined by
 * four ladders and the mausoleum's roof hatch; no jump in the route.
 *
 * Beats: drop onto the west island (seal 1) → the dissolving bridge (it holds while you move, gives way if you
 * stand and fight on it: you drop to the cloud sea, never further) → the mausoleum: the Bell Warden holds its hall
 * (three tiles clear of the roof-hatch ladder, so its toll never shakes Nil off it; T14 review), a sentinel slot by
 * seal 2 → the roof hatch: a bearer and an acolyte slot on the roof → the east
 * bridge, a warden slot at its head → the east island (a bearer, the index gate); below, the cloud sea: a bearer
 * under the west island, a flitter slot, seal 3. Bearers flee along their road and cower at its ends.
 *
 * Threat (§6.1, budget 16): the Bell Warden (3, set piece), a warden slot (3), a sentinel slot (2.5), a ranged slot
 * (2), a flitter slot, three bearer crawler slots. Secret: the east island's root wall on the cloud sea is cracked
 * (the ossuary niche: an urn).
 */
import type { LevelDef } from '../../../schema/index.ts';

const LEVEL: LevelDef = {
  id: '6S',
  name: 'The Drifting Graves',
  shape: 'islands',
  grid: [
    '########################################################################', //  0 cumulus over the sky cemetery
    '########################################################################', //  1
    '##################::::::::#######################::::::::###############', //  2 gaps in the cloud ceiling
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  3
    ':::::::::::::::::::::::::::::::b:::::l:::::r::::::::::::::::::::::::::::', //  4 the mausoleum roof: a bearer slot, candles, an acolyte slot
    '::::::::::::::::::::::::#H######################::::::::::::::::::::::::', //  5 the roof hatch ladder (x 25)
    '::::::::::::::::::::::::#H######################::::::::::::::::::::::::', //  6
    '::::::::::::::::::::::::.H......................::::::::::::::::::::::::', //  7 the mausoleum hall
    ':::S::::::::::::::::::::.H......................::::::::::::::::::::::::', //  8 'S': Nil drops onto the west island
    '::::::::::::::::::::::::.H......................::::::::::::::::::::::::', //  9
    '::::::::::::::::::::::::.H......................::::::::::::::::::::::::', // 10
    '::::::l::::P::::::::::::.H.....w.l..P....t...l..:::::::::k::::b::l:::E::', // 11 island W: candles, seal 1 | the hall: the Bell Warden, candles, seal 2, a sentinel slot | island E: a warden slot at the bridgehead, a bearer slot, candles, 'E' the index gate
    '#################H-----H########################H-----H#################', // 12 dissolving cloud bridges between ladders up from the cloud sea (x 17, 23, 48, 54)
    '#################H:::::H########################H:::::H#################', // 13
    '#################H:::::H########################H:::::H#################', // 14
    '#################H:::::H########################H:::::H#################', // 15
    '#################H:::::H:::##################:::H:::::H#################', // 16 the mausoleum island's underside
    '#################H:::::H:::::::##########:::::::H:::::H#################', // 17
    '##:::::::::::::::H:::::H::::::::::::::::::::::::H:::::H:::::::::::::####', // 18 the cloud sea under the islands; the east island's root
    '##:::::::::::::::H:::::H::::::::::::f:::::::::::H:::::H:::::::::::::%...', // 19 a flitter slot over the cloud sea | the cracked root wall (%)
    '##:::::::::::::::H:::::H::::::::::::::::::::::::H:::::H:::::::::::::%...', // 20
    '##:::::::b:::::::H:::::H::::l:::::::::::::P::l::H:::::H:::::::::::::%.ul', // 21 a bearer slot under the west island | candles, seal 3 | the ossuary niche: an urn, candles
    '########################################################################', // 22 the cloud sea floor
    '########################################################################', // 23
    '########################################################################', // 24
    '########################################################################', // 25
  ],
  legend: {
    b: { id: 'mob', props: { role: 'crawler', bearer: true } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    t: { id: 'mob', props: { role: 'sentinel' } },
    k: { id: 'mob', props: { role: 'warden', facing: -1 } },
    w: { id: 'bell-warden', props: { role: 'warden', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  notes:
    'Shape: islands, three flat-topped cloud islands of the sky cemetery over the cloud sea. Landmark: the mausoleum on ' +
    'the middle island, a hall with a walkable roof. Signature feature: dissolving cloud bridges join the islands: they ' +
    'hold while you move and give way under a fight, dropping you to the cloud sea, with a ladder back up at every ' +
    'bridgehead; Bell Wardens hold the bridgeheads. The Hunt: three bearers flee along their roads (the roof, the cloud ' +
    'sea, the east island). Route: S → seal 1 → the west bridge → the Bell Warden in the hall → seal 2 → the roof ' +
    'hatch (a bearer, an acolyte slot) → the east bridge (a warden slot) → the east island (a bearer) → the cloud sea ' +
    "(a bearer, seal 3, a flitter slot) → the index gate. Secret: % in the east island's root on the cloud sea (an " +
    'urn). Target 50–80 s.',
};

export default LEVEL;
