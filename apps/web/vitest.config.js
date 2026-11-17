import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Ant Design/jsdom suites are memory-heavy; avoid competing DOM workers in CI.
    fileParallelism: false,
    testTimeout: 20000,
    setupFiles: ['./test/setup.js'],
    restoreMocks: true,
  },
});
