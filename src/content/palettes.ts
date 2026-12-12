/**
 * Every palette in the game (DESIGN_BIBLE §12). Pure data; the source of truth for colours.
 * Ramps run dark → light. v1's palettes (its BIBLE §11), reused as they are; `npm run palette:sheet` draws them.
 * Framework-owned: streams read these and copy the ramps they need into their BiomeDef.
 */

/** A biome's colours plus its light setup. */
export interface Palette {
  /** Display name. */
  readonly name: string;
  /** Named ramps, darkest first. */
  readonly ramps: Readonly<Record<string, readonly string[]>>;
  /** Fog colour for parallax layers. */
  readonly fog?: string;
  /** Light colours (light pools, glows). */
  readonly lights?: readonly string[];
  /** Darkness layer strength: 0 = no darkness, 1 = black outside lights. */
  readonly darkness?: number;
}

export const CLUBS: Palette = {
  name: '♣ Lanternroot Hollows',
  ramps: {
    void: ['#07060f', '#0d0f22', '#141a35', '#1d2747'],
    stone: ['#232a4a', '#2f3a60', '#3f4f7a', '#56679a'],
    moss: ['#0f3b3f', '#17605e', '#1f8a7f', '#39b8a0'],
    biolume: ['#5fe3d2', '#a8fff0'],
    amber: ['#7a3e12', '#c26a1e', '#f0a33a', '#ffd98a'],
    crystal: ['#4b2a7a', '#7c4fc0', '#b48cf0'],
    root: ['#24181a', '#3e2a24', '#5e4232'],
  },
  fog: '#141a35',
  lights: ['#5fe3d2', '#f0a33a'],
  darkness: 0.75,
};

export const SPADES: Palette = {
  name: '♠ Pale Firmament',
  ramps: {
    sky: ['#a9b9d9', '#c5d3ea', '#dfe8f5'],
    cloud: ['#9796b5', '#b9b8d0', '#dcdbe9', '#f2f1f7', '#ffffff'],
    shadow: ['#3b3a5a', '#5d587f', '#7d78a6'],
    pearl: ['#a8843f', '#d9b870', '#f4e3b5'],
    ink: ['#0b0a12', '#1c1a2a', '#312c45', '#4a4166'],
    violet: ['#6b3fa0', '#9d6ad8'],
    crimson: ['#c0263b', '#ff5468'],
    bronze: ['#8a5a2b', '#c48a45'],
  },
  fog: '#e8eef8',
  lights: ['#f4e3b5'],
  darkness: 0.15,
};

export const DIAMONDS: Palette = {
  name: '♦ Crimson Weald',
  ramps: {
    shadow: ['#120608', '#22090f', '#3a0e18'],
    foliage: ['#571424', '#7a1f30', '#a3303f', '#c8504f'],
    bark: ['#2a1610', '#46261a', '#6b3d27', '#8e5a3a'],
    roseGold: ['#e8a07a', '#ffd2a8', '#f2a0a8'],
    steel: ['#2b3038', '#4a5260', '#7a8494', '#b8c2cf', '#eef2f6'],
    azure: ['#1c4590', '#2f6fd0'],
    heraldGold: ['#9c7224', '#e3b440'],
    torch: ['#ffb070'],
  },
  fog: '#3a0e18',
  lights: ['#ffd2a8', '#ffb070'],
  darkness: 0.45,
};

export const HEARTS: Palette = {
  name: '♥ Ember Peaks',
  ramps: {
    sky: ['#2e1f4a', '#6a2f6e', '#b8406e', '#f0645e', '#ff9e5e', '#ffd36e'],
    rock: ['#2a1a2e', '#45283f', '#6e3a48', '#a5543f', '#e08848'],
    violet: ['#1d1430', '#3a2550'],
    snow: ['#f7c6b0', '#ffe9d6'],
    teal: ['#123b4a', '#1f6377', '#3a98a8', '#fff6ee'],
    ember: ['#ff7a2a', '#ffc04a'],
    wood: ['#5a3a28', '#8a5f3a'],
    blush: ['#ffb3a0'],
  },
  fog: '#b8406e',
  lights: ['#ffc04a'],
  darkness: 0.3,
};

export const VOID: Palette = {
  name: 'The Void',
  ramps: {
    void: ['#050308', '#120a1f', '#241338', '#3d1d5e', '#6a2fa0', '#a35cf0'],
    goldEdge: ['#9a7a3a', '#e6c27a', '#fff1c9'],
    voidFire: ['#5a1f8a', '#b04cff', '#e6b3ff'],
    bone: ['#6e6478', '#b8aec4', '#ece6f4'],
    blood: ['#6a0f24', '#c0263b'],
    eyeTeal: ['#1f5a5a', '#4fd1c5'],
    dealer: ['#0b0714', '#2a1f3a', '#ffd9a0'],
  },
  fog: '#120a1f',
  lights: ['#a35cf0'],
  darkness: 0.6,
};

/**
 * Motley's big top, bright and whimsical (the user, 2026-12-12: "a little more brightly colored and whimsical"):
 * candy-striped canvas, painted wood, bright gilt, a cream stripe, party colours for bunting, balloons, bulbs and
 * fireworks, and a twilight sky per Joker (Red: a sunset; Black: a moonlit night; Loki: an aurora), darkest first.
 */
export const SHOP: Palette = {
  name: "Motley's big top",
  ramps: {
    wood: ['#4a2418', '#8a4a2c', '#c87a44'],
    candle: ['#d06a1a', '#ffb038', '#fff09a'],
    inkParch: ['#0d0a10', '#fff4dc'],
    masks: ['#d4dcf0', '#ffd860'],
    redCanvas: ['#4a0a24', '#9a1638', '#e0304a', '#ff5e5e', '#ff9a86', '#ffd8c4'],
    blackCanvas: ['#100c1e', '#241c3c', '#3c3462', '#625a8e', '#a49cd0', '#f6f2ff'],
    lokiCanvas: ['#082a1c', '#0f5a34', '#1e9a4c', '#46d06c', '#a4f084', '#eeffc8'],
    trim: ['#b8761e', '#ffcc3a', '#fff2a0'],
    silverTrim: ['#8a92b8', '#dfe6fa', '#ffffff'],
    cream: ['#d8b48c', '#f0d6b0', '#fff3dc'],
    party: ['#ff4f7b', '#ffd23f', '#3fd8c8', '#8a7bff', '#ff8f3a', '#86e05a'],
    teal: ['#17706e', '#3fd8c8', '#b0fff2'],
    pink: ['#9a1e50', '#ff4f7b', '#ffb0c8'],
    violet: ['#3e2a8a', '#8a7bff', '#d0c8ff'],
    redSky: ['#1c1240', '#2f1a5c', '#4c2276', '#762a86', '#a8368a', '#dc4c88', '#ff7a80', '#ffb486'],
    blackSky: ['#0a0e2a', '#121a44', '#1c2a62', '#28407e', '#365a98', '#4a7ab0', '#6aa0c4', '#a8d0dc'],
    lokiSky: ['#0a1430', '#122046', '#1a2e5a', '#1e4466', '#22606e', '#2e8478', '#58b088', '#a8dca0'],
  },
  fog: '#a8368a',
  lights: ['#ffb038'],
  darkness: 0.18,
};

export const TABLE: Palette = {
  name: 'The table',
  ramps: {
    felt: ['#0a0f24', '#121a3a', '#3c4f9a'],
    room: ['#050308', '#0b1430', '#cfd8ff'],
    walnut: ['#1e120c', '#3a2416', '#5e3a22', '#8a5a34'],
    brass: ['#6a4a1a', '#b08a3a', '#e8c870'],
    candle: ['#ff8a2a', '#ffb070', '#ffc860', '#fff4d0', '#e8dcc0'],
    fill: ['#120806', '#2a3a80'],
    dealer: ['#050508', '#ffd9a0'],
    cardBack: ['#060a1c', '#101a3c', '#2a3f7a', '#d9b25e'],
  },
};

export const UI: Palette = {
  name: 'UI',
  ramps: {
    ink: ['#0d0a10', '#120e16', '#221a29', '#5a5060'],
    gilt: ['#7a5a24', '#c9a352', '#f0d38a'],
    text: ['#b7a888', '#ecdfc2'],
    status: ['#c0263b', '#ff5468', '#7fd89a'],
    suits: ['#5fe3d2', '#c5d3ea', '#e8a07a', '#ff9e5e'],
  },
};

/** Any sprite may use these (DESIGN_BIBLE §12.6). */
export const UNIVERSAL: Palette = {
  name: 'Universal',
  ramps: {
    ink: ['#0d0a10'],
    flash: ['#ffffff'],
    glint: ['#fff4c8'],
    gold: ['#e0a040', '#ffd88a'],
    pop: ['#ff5468'],
  },
};

/** Nil's 16 colours (DESIGN_BIBLE §2.1); only on Nil, his weapon and his effects. */
export const NIL: Palette = {
  name: 'Nil',
  ramps: {
    outline: ['#0d0a10'],
    cloak: ['#171822', '#282d44', '#48557c'],
    lining: ['#8a6a2a', '#c9a352', '#f0d38a'],
    scarf: ['#5a1e27', '#8e3039', '#b9524f'],
    mask: ['#b9b1a8', '#ece6dc'],
    ember: ['#ff8a3a', '#ffe0a8'],
    blade: ['#0b0a12', '#8f8aa8'],
  },
};

/** Biome palettes by biome id. */
export const BIOME_PALETTES: Readonly<Record<string, Palette>> = { C: CLUBS, S: SPADES, D: DIAMONDS, H: HEARTS, void: VOID, shop: SHOP };

/** Every palette, in sheet order. */
export const ALL_PALETTES: readonly Palette[] = [CLUBS, SPADES, DIAMONDS, HEARTS, VOID, SHOP, TABLE, UI, UNIVERSAL, NIL];
