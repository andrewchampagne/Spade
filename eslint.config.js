import tseslint from 'typescript-eslint';

// Hard rule 2 (CLAUDE.md) and ARCHITECTURE §4.1: pure code is deterministic TypeScript that runs in Node.
// Pure = src/sim/** and every src/content/** file EXCEPT *.view.ts / *.view.tsx.

const NO_WALL_CLOCK_OR_RANDOM = [
  { object: 'Math', property: 'random', message: 'Pure code is deterministic: use a seeded RNG stream (src/core/rng.ts).' },
  { object: 'Date', property: 'now', message: 'Pure code must not read wall-clock time: count ticks.' },
  { object: 'performance', property: 'now', message: 'Pure code must not read wall-clock time: count ticks.' },
];

const NO_DOM_GLOBALS = [
  'window',
  'document',
  'localStorage',
  'sessionStorage',
  'navigator',
  'requestAnimationFrame',
  'performance',
  'AudioContext',
].map((name) => ({ name, message: 'Pure code runs headless in Node: no DOM globals.' }));

const NO_PRESENTATION_PACKAGES = {
  group: ['phaser', 'phaser/*', 'three', 'three/*', 'postprocessing', 'preact', 'preact/*', '@preact/*', '@dimforge/*'],
  message: 'Pure code must not import Phaser, three, Preact or Rapier (type-only imports are fine).',
  allowTypeImports: true,
};

const NO_VIEW_PATHS = {
  group: ['**/table/**', '**/phaser/**', '**/ui/**', '**/audio/**', '**/game/**', '**/debug/**', '**/*.view', '**/*.view.ts', '**/*.view.tsx'],
  message: 'Pure code must not import view code (type-only imports are fine).',
  allowTypeImports: true,
};

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'src-tauri/**', 'artifacts/**', '.claude/**'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: tseslint.parser },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      'no-debugger': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'prefer-const': 'error',
    },
  },
  {
    // The purity block.
    files: ['src/sim/**/*.ts', 'src/content/**/*.ts', 'src/content/**/*.tsx'],
    ignores: ['src/content/**/*.view.ts', 'src/content/**/*.view.tsx'],
    rules: {
      'no-restricted-properties': ['error', ...NO_WALL_CLOCK_OR_RANDOM],
      'no-restricted-globals': ['error', ...NO_DOM_GLOBALS],
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [NO_PRESENTATION_PACKAGES, NO_VIEW_PATHS] }],
    },
  },
);
