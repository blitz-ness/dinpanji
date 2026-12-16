import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: [
      'src/core/**/*.test.ts',
      'src/ui/icons/**/*.test.ts',
      'src/i18n/**/*.test.ts',
      'src/store/**/*.test.ts',
      'src/sync/**/*.test.ts',
      'src/reminders/**/*.test.ts',
      'src/work/**/*.test.ts',
      'plugins/**/*.test.ts',
      'scripts/**/*.test.ts',
      'src/ui/tokens.test.ts',
      'desktop/src/**/*.test.ts',
    ],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/sync/**/*.ts'],
      exclude: ['src/sync/**/*.test.ts', 'src/reminders/**/*.test.ts', 'src/sync/index.ts', 'src/sync/transport.ts'],
      // CLAUDE.md: sync code keeps at least 90% test coverage.
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
});
