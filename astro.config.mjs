import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  site: 'https://foundrs.club',
  output: 'server',
  adapter: cloudflare(),
});
