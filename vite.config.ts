import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildId } from './build-id';

/**
 * The question archive, built once here instead of in every browser
 * (src/graph/make-archive.ts): a hashed JSON asset in the build, served from
 * memory in dev. `import url from 'virtual:archive-url'` gives its address,
 * and the page starts downloading it before any script runs.
 */
function archive(): Plugin {
  const ID = 'virtual:archive-url';
  const RESOLVED = '\0' + ID;
  let command: 'build' | 'serve' = 'serve';
  let ref = '';
  let dev: Promise<string> | null = null;
  const devJson = (server: ViteDevServer) =>
    (dev ??= server.ssrLoadModule('/src/graph/make-archive.ts').then((m) => (m as { archiveJson(): string }).archiveJson()));
  return {
    name: 'archive',
    configResolved(config) {
      command = config.command;
    },
    buildStart() {
      if (command !== 'build') return;
      const dir = mkdtempSync(join(tmpdir(), 'domino-archive-'));
      const out = join(dir, 'archive.json');
      execFileSync(process.execPath, ['--import', 'tsx', 'scripts/build-archive.ts', out], { stdio: 'inherit' });
      ref = this.emitFile({ type: 'asset', name: 'archive.json', source: readFileSync(out) });
      rmSync(dir, { recursive: true, force: true });
    },
    resolveId(id) {
      return id === ID ? RESOLVED : undefined;
    },
    load(id) {
      if (id !== RESOLVED) return;
      return command === 'build' ? `export default import.meta.ROLLUP_FILE_URL_${ref};` : `export default '/archive.json';`;
    },
    configureServer(server) {
      // Rebuild after data or graph code changes.
      server.watcher.on('change', (file) => {
        if (/[\\/]src[\\/](graph|knowledge)[\\/]/.test(file)) dev = null;
      });
      server.middlewares.use('/archive.json', (_req, res, next) => {
        devJson(server).then((json) => {
          res.setHeader('Content-Type', 'application/json');
          res.end(json);
        }, next);
      });
    },
    transformIndexHtml(_html, ctx) {
      if (command !== 'build' || !ctx.bundle) return;
      const asset = Object.values(ctx.bundle).find((c) => c.type === 'asset' && c.names.includes('archive.json'));
      return asset ? [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: '', href: `./${asset.fileName}` }, injectTo: 'head' }] : undefined;
    },
  };
}

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(buildId()) },
  plugins: [react(), tailwindcss(), archive()],
  server: { port: 5173, strictPort: true },
});
