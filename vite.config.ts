import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// GitHub Pages serves the site from /<repo-name>/. Override with VITE_BASE if the repo is renamed.
const pagesBase = process.env.VITE_BASE ?? '/factory-tycoon-p2p/';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'serve' && !isPreview ? '/' : pagesBase,
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (id.includes('three') || id.includes('@react-three') || id.includes('postprocessing')) return 'vendor-3d';
            if (id.includes('recharts') || id.includes('d3-') || id.includes('@xyflow')) return 'vendor-charts';
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
}));
