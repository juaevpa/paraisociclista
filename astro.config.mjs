import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// URLs que existían en WordPress y no se migraron a Sanity (daban 404): 301 a la
// página más útil, para no perder visitas ni la autoridad de enlaces antiguos.
const legacyRestaurants = [
  'cafeteria-pasaje-by-run-run', 'cafeteria-el-poblet-de-xativa', 'heladeria-la-ibense',
  'las-delicias-forn-de-pla-cafeteria-y-pasteleria', 'cafe-del-mercat', 'granier-2', 'la-miga-artesanal',
  'polideportivo-novetle', 'bar-plazza', 'el-mosset-mediterrani', 'pans-company', 'casa-planes',
];
const redirects = {
  ...Object.fromEntries(
    legacyRestaurants.map((s) => [`/restaurantes/${s}/`, { status: 301, destination: '/donde-comer-en-xativa/' }])
  ),
  '/explorar/naturaleza/sierra-vernissa/': { status: 301, destination: '/explorar/naturaleza/sierra-de-vernissa/' },
  '/explorar/gastronomia/restaurantes-historicos/': { status: 301, destination: '/donde-comer-en-xativa/' },
};

// https://astro.build/config
export default defineConfig({
  integrations: [
    // /sitemap-index.xml para Search Console. /rutas/ se renderiza en servidor (filtros),
    // así que no sale sola: se añade a mano. El buscador y las páginas legales no se indexan.
    sitemap({
      customPages: ['https://paraisociclista.com/rutas/'],
      // Fuera también las fichas ocultas (noindex): ver HIDDEN_HOTELS en src/lib/hotelCoords.ts.
      filter: (page) =>
        !/\/(buscar|aviso-legal|cookies|privacidad|404)\/?$/.test(page) &&
        // Fichas de restaurante: noindex (poco texto propio); se posiciona /donde-comer-en-xativa/.
        !/\/restaurantes\/[^/]+\/?$/.test(page) &&
        !/\/alojamiento\/(area-de-servicio-gasaqui|naturjove-2)\/?$/.test(page),
    }),
  ],
  // Astro 5: 'static' ya hace lo que antes hacía 'hybrid'. Las páginas con
  // `export const prerender = false` (rutas/index, buscar) se renderizan en Vercel.
  redirects,
  output: 'static',
  // Una sola URL por página: sin barra final redirige (308) a la versión con barra.
  trailingSlash: 'always',
  // Astro 7 usa 'jsx' por defecto y se come los espacios entre texto y etiquetas ("deStay22").
  compressHTML: true,
  adapter: vercel(),
  site: 'https://paraisociclista.com',
});
