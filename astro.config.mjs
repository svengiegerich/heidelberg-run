// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://heidelberg.run',
  trailingSlash: 'ignore',
  build: {
    // keep legacy URLs: foo.astro -> foo.html, foo/index.astro -> foo/index.html
    format: 'preserve',
  },
  devToolbar: { enabled: false },
});
