import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Where the built site lives:
// - Vercel (sets VERCEL=1 during its build) and most hosts serve it from the root: '/'.
// - GitHub Pages serves it from /<repo-name>/.
// VITE_BASE always wins, e.g. if the repo is renamed.
const pagesBase = process.env.VITE_BASE ?? (process.env.VERCEL ? '/' : '/factory-tycoon-p2p/');

// Full public address of the site, used for link previews (LinkedIn, WhatsApp, X…),
// which need absolute image URLs. SITE_URL always wins.
function siteUrl(): string {
  const env = process.env;
  const withSlash = (u: string) => (u.endsWith('/') ? u : `${u}/`);
  if (env.SITE_URL) return withSlash(env.SITE_URL);
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}/`;
  if (env.GITHUB_ACTIONS && env.GITHUB_REPOSITORY) {
    const [owner = '', repo = ''] = env.GITHUB_REPOSITORY.split('/');
    return `https://${owner.toLowerCase()}.github.io/${repo}/`;
  }
  return 'https://factory-tycoon-p2p.vercel.app/';
}

const socialMeta = (): Plugin => ({
  name: 'social-meta',
  transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl()),
});

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'serve' && !isPreview ? '/' : pagesBase,
  plugins: [react(), socialMeta()],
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
