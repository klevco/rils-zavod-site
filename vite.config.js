import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import nejroseti from './nejroseti.js';

const page = (p) => fileURLToPath(new URL(p, import.meta.url));

// Адрес сайта. Сменился адрес (свой домен): поменять здесь и пересобрать.
const SITE_URL = 'https://zavod.klevc.com';

export default defineConfig({
  base: './',
  server: { port: 4310, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4310, strictPort: true, host: '127.0.0.1' },
  // две страницы: главная и условия (/usloviya/)
  build: { target: 'es2019', assetsInlineLimit: 0, rollupOptions: { input: { main: page('./index.html'), usloviya: page('./usloviya/index.html') } } },
  plugins: [
    {
      name: 'site-url',
      transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', SITE_URL),
    },
    // для поиска и нейросетей: разметка JSON-LD, robots.txt, sitemap.xml, llms.txt (подробно в nejroseti.js)
    nejroseti(SITE_URL),
  ],
});
