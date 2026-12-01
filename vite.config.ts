import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// E2E tests run against stable fixture notes, so adding or removing real words never breaks them.
const fixtureNotes = fileURLToPath(new URL('./tests/fixtures/notes.json', import.meta.url));
const fixtureAlltag = fileURLToPath(new URL('./tests/fixtures/alltag.ts', import.meta.url));
const fixtureSpeaking = fileURLToPath(new URL('./tests/fixtures/konusma.ts', import.meta.url));

export default defineConfig(({ mode }) => ({
  // Relative base works on GitHub Pages regardless of the repository name.
  base: './',
  build: {
    // The main chunk is mostly cards.json (needed on the first screen); grammar and street German load lazily.
    chunkSizeWarningLimit: 900,
  },
  resolve: {
    alias:
      mode === 'e2e'
        ? [
            { find: /^.*\/data\/cards\.json$/, replacement: fixtureNotes },
            { find: /^.*\/data\/alltag$/, replacement: fixtureAlltag },
            { find: /^.*\/data\/konusma$/, replacement: fixtureSpeaking },
          ]
        : [],
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
}));
