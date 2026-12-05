import { defineConfig } from 'vitest/config';
import { buildId } from './build-id';
// The archive is large: building it and playing simulated runs takes seconds, not milliseconds.
// Tests build the graph from source, so the archive's address is only a placeholder here.
export default defineConfig({
  define: { __BUILD__: JSON.stringify(buildId()) },
  plugins: [{ name: 'archive-url', resolveId: (id) => (id === 'virtual:archive-url' ? '\0archive-url' : undefined), load: (id) => (id === '\0archive-url' ? "export default '/archive.json';" : undefined) }],
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 120_000, hookTimeout: 120_000 },
});
