import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Where the built site lives:
// - Vercel (sets VERCEL=1 during its build) and most hosts serve it from the root: '/'.
// - GitHub Pages serves it from /<repo-name>/.
// VITE_BASE always wins, e.g. if the repo is renamed.
const pagesBase = process.env.VITE_BASE ?? (process.env.VERCEL ? '/' : '/factory-tycoon-p2p/');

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
