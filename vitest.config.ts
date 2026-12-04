import { defineConfig } from 'vitest/config';

// Unit tests run in Node, so everything they import must be pure (ARCHITECTURE §11).
// tests/unit/ is the framework's; tests/<stream>/ belongs to each Phase 3 stream.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    environment: 'node',
    testTimeout: 30000,
  },
});
