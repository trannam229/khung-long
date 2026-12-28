import { defineConfig } from 'vite';
import { statsDev } from './tools/stats-dev.js';
import { pages } from './tools/pages.js';
export default defineConfig({
  plugins: [statsDev(), pages()],
  server: { port: 5180, strictPort: true, watch: { ignored: ['**/assets-src/**', '**/.shots/**'] } },
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 3000, rollupOptions: { input: ['index.html', 'admin/index.html'] } },
});
