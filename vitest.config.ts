import { defineConfig } from 'vitest/config';
// The archive is large: building it and playing simulated runs takes seconds, not milliseconds.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 120_000, hookTimeout: 120_000 } });
