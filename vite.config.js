import { defineConfig } from 'vite';
export default defineConfig({
  server: { port: 5180, strictPort: true, watch: { ignored: ['**/assets-src/**', '**/.shots/**'] } },
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 3000 },
});
