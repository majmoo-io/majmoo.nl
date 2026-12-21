import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://majmoo.nl',
  output: 'server',
  // Match the public form Origin when the HTTPS proxy connects to Node over HTTP.
  security: { allowedDomains: [{ protocol: 'https', hostname: 'majmoo.nl', port: '443' }] },
  // Leave room for 10 MiB flyers, multipart framing and the upload route's own 413.
  adapter: node({ mode: 'standalone', bodySizeLimit: 12 * 1024 * 1024 }),
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
