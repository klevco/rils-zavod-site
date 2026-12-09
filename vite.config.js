import { defineConfig } from 'vite';

// Адрес сайта. Сменился адрес (свой домен): поменять здесь и пересобрать.
const SITE_URL = 'https://klevco.github.io/rils-zavod-site';

export default defineConfig({
  base: './',
  server: { port: 4310, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4310, strictPort: true, host: '127.0.0.1' },
  build: { target: 'es2019', assetsInlineLimit: 0 },
  plugins: [
    {
      name: 'site-url',
      transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', SITE_URL),
    },
  ],
});
