import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
  test: {
    include: ['core/test/**/*.test.ts', 'app/src/**/*.test.ts', 'app/src/**/*.test.tsx'],
    environment: 'node',
  },
});
