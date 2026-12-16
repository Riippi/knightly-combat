import { defineConfig } from 'vitest/config';

export default defineConfig({
  // relative asset paths, so the build runs from any folder (itch.io, a desktop wrapper)
  base: './',
  build: {
    target: 'es2022',
    // Phaser alone is over a megabyte; that is expected
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
