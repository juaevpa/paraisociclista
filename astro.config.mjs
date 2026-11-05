import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// https://astro.build/config
export default defineConfig({
  integrations: [
    tailwind(),
    // /sitemap-index.xml para Search Console. /rutas/ se renderiza en servidor (filtros),
    // así que no sale sola: se añade a mano. El buscador y las páginas legales no se indexan.
    sitemap({
      customPages: ['https://paraisociclista.com/rutas/'],
      filter: (page) => !/\/(buscar|aviso-legal|cookies|privacidad)\/?$/.test(page),
    }),
  ],
  // Astro 5: 'static' ya hace lo que antes hacía 'hybrid'. Las páginas con
  // `export const prerender = false` (rutas/index, buscar) se renderizan en Vercel.
  output: 'static',
  adapter: vercel(),
  site: 'https://paraisociclista.com',
});
