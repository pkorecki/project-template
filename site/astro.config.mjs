import { defineConfig } from 'astro/config';
import project from '../project.config.json' with { type: 'json' };

export default defineConfig({
  site: `https://${project.domain}`,
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  vite: {
    build: {
      // Inline scripts would need 'unsafe-inline' in the CSP (infra/modules/static-site/edge.js).
      assetsInlineLimit: 0,
    },
  },
});
