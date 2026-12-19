import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://majmoo.nl',
  output: 'server',
  // Leave room for 10 MiB flyers, multipart framing and the upload route's own 413.
  adapter: node({ mode: 'standalone', bodySizeLimit: 12 * 1024 * 1024 }),
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
