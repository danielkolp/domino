import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Start downloading the archive chunk with the page instead of after the app script runs. */
function preloadArchive(): Plugin {
  return {
    name: 'preload-archive',
    apply: 'build',
    transformIndexHtml(html, ctx) {
      const chunk = Object.values(ctx.bundle ?? {}).find(
        (c) => c.type === 'chunk' && c.isDynamicEntry && /[\\/]src[\\/]engine[\\/]source\.ts$/.test(c.facadeModuleId ?? ''),
      );
      if (!chunk) return html;
      return [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: `./${chunk.fileName}` }, injectTo: 'head' }];
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), preloadArchive()],
  server: { port: 5173, strictPort: true },
});
