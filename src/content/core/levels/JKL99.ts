/**
 * The mechanics showcase (P2-T08): a `test: true` playground with every framework mechanic and interactable, so the
 * streams can see what they skin. Played at `?card=JKL99` (a Loki Joker number no run reaches: Loki makes JKL1, JKL2…
 * and is bought once), so it never replaces a real card. Landscape 54×38 (interior 50×34), the graybox biome.
 *
 * Band A (top, left → right): a bounce pad up to seal 1, an updraft to seal 2 on a one-way shelf, a crumbling ledge
 * over spikes, one-way stairs, a gust zone, the drop. Band B (right → left): a vine out of a pit, a rope over
 * spikes, a glowbloom lighting a bridge over spikes, the drop. Band C: tablet, fountain, chest, two ware pedestals,
 * two altar pedestals, Fool's Fortune, a training dummy, the exit. The God's Flip: `__SPADE__.flip()`.
 */
import type { LevelDef } from '../../../schema/index.ts';

const SHOWCASE: LevelDef = {
  id: 'JKL99',
  name: 'The Mechanism',
  biome: 'graybox',
  test: true,
  grid: [
    '..................................................',
    '..................................................',
    '.........P...&&..P..............===...............',
    '........###..&&====...............................',
    '.............&&...................................',
    '.............&&.............===...................',
    '.............&&...................................',
    '.............&&...................................',
    '#####**#############------####################...#',
    '####################^^^^^^####################...#',
    '##############################################...#',
    '..................................................',
    '..................................................',
    '..................................................',
    '..................................................',
    '............................................|.....',
    '............................................|.....',
    '........................................###.|.....',
    '........................................###.|.....',
    '........................................###.|.....',
    '........................................###.|.....',
    '........................................###.|.....',
    '........................b...............###.|.....',
    '...#####++++++++++++++##########^^^^^^^^##########',
    '...#####^^^^^^^^^^^^^^############################',
    '...###############################################',
    '..................................................',
    '..................................................',
    '..................................................',
    '..................................................',
    '..................................................',
    '..................................................',
    '..................................................',
    '.....t...f...c....h..i...a..z...o.....d...........',
  ],
  legend: {
    b: 'glowbloom',
    t: {
      id: 'tablet',
      props: {
        title: 'The Mechanism',
        text: 'Every trick the Dealer builds his cards from. Bounce, ride the draft, outrun the crumble, climb, swing, strike the bloom to light the bridge.',
      },
    },
    f: 'fountain',
    c: 'chest',
    h: { id: 'pedestal', props: { ware: 'heart-tonic' } },
    i: { id: 'pedestal', props: { ware: 'invincibility-potion' } },
    a: { id: 'pedestal', props: { altar: 1 } },
    z: { id: 'pedestal', props: { altar: 2 } },
    o: 'fortune',
    d: 'dummy',
  },
  entities: [
    { id: 'gust', x: 36, y: 1, props: { w: 9, h: 7, dir: 1, period: 480, phase: 0 } },
    { id: 'rope', x: 37, y: 11, props: { length: 5 } },
  ],
  notes:
    'Mechanics showcase (test). Seals: one on the bounce ledge, one on the updraft shelf. The rope and gust are ' +
    'modelled as a vine and calm by levels:check; the bridge opens once the glowbloom is reached.',
};

export default SHOWCASE;
