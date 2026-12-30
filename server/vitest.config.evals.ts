import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

// calls real models (costs money): needs a filled .env and MongoDB running
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['test/evals/**/*.eval.ts'],
    fileParallelism: false,
    testTimeout: 120_000,
  },
});
