# Paraíso Ciclista — Guía del proyecto (para Claude)

> Lee esto antes de tocar nada. Resume la arquitectura para no reinvestigar cada vez.

## Qué es

Guía de cicloturismo de **Xàtiva** (La Costera, València). **NO es un tema de
WordPress** aunque viva en `wp-content/themes/paraiso-modern/`. Es un sitio
**Astro + Sanity CMS**, desplegado en **Vercel**. Dominio: `https://paraisociclista.com`.
Estética editorial: serif **Fraunces** + sans **Plus Jakarta Sans**, paleta **stone**.

## Stack y comandos

- **Astro 5** (actualizado el 05/11/2026 desde Astro 4) `output: 'static'` (SSG por defecto; las páginas con `prerender = false` se renderizan en servidor) + adapter `@astrojs/vercel`. Node 22. Ver [astro.config.mjs](astro.config.mjs).
- **Sitemap** con `@astrojs/sitemap` → `/sitemap-index.xml` (`/rutas/` añadida a mano porque es SSR; fuera buscador y legales) y `public/robots.txt`. Google Analytics `G-PTN9SBBMHK` en Layout.astro.
- **npm 11 bloquea los scripts de instalación**: tras `npm install`, ejecutar `npm install-scripts approve esbuild sharp` y `npm rebuild esbuild sharp`, o Astro no arranca.
- **Sanity** headless CMS. `projectId: 'kb9dsoe4'`, `dataset: 'production'`. Cliente en [src/lib/sanity.ts](src/lib/sanity.ts) (`useCdn: true`).
- **Tailwind** (clases utilitarias inline; sin archivo CSS global salvo el `<style is:global>` de [Layout.astro](src/layouts/Layout.astro)).
- Dev frontend: `npm run dev` (`http://localhost:4321`). Build: `npm run build`.
- Sanity Studio: en `/sanity` (`npm run dev` → `localhost:3333`, `npm run deploy`).
- La carpeta `/migration` son scripts puntuales WordPress→Sanity; ignorar salvo migraciones.

## Estructura clave

- `src/pages/` — rutas del sitio (file-based routing):
  - `index.astro` (home), `rutas/`, `alojamiento/`, `restaurantes/`, `explorar/`, `blog/`, `buscar.astro`, `sobre-nosotros.astro`.
  - Páginas `[slug].astro` usan `getStaticPaths()` + query `*BySlug` de Sanity.
  - `explorar/[categoria]/[lugar].astro` es ruta anidada categoría/lugar.
- `src/components/` — `Header`, `Footer`, `Logo`, `*Card` (RouteCard, HotelCard, RestaurantCard, PlaceCard, CategoryCard), `Stay22Map`.
- `src/lib/` — `sanity.ts` (cliente + **todas las queries GROQ** + `urlFor` imágenes + tipos), `stay22.ts` (afiliación), `fixPortableText.ts`, `placeImages.ts`, `postImages.ts`.
- `src/layouts/Layout.astro` — `<head>`, fuentes, estilos globales (`.prose`, animaciones).
- `sanity/schemas/` — modelos: `route`, `routeDifficulty`, `routeType`, `hotel`, `restaurant`, `explorePlace`, `exploreCategory`, `blogPost`.

## Modelos de contenido (campos que importan)

- **route**: title, slug, mainImage, description (Portable Text), excerpt, distance, elevation, duration, `difficulty`→ref(routeDifficulty: title/slug/color/description), `routeType`→ref(routeType: title/slug/icon), gpxFile (url), mapEmbed (HTML embed Wikiloc), featured, gallery. **Sin coordenadas propias.**
- **hotel**: title, slug, mainImage, gallery, description, rating(1-5), priceLevel(1-4), address, phone, website, **`location` (geopoint {lat,lng})**, amenities[].
- **restaurant**: igual que hotel + reviews[], **`location` geopoint**.
- **explorePlace**: title, slug, mainImage, description, excerpt, address, **`location` geopoint**, historicalPeriod, gallery, `category`→ref(exploreCategory).
- Imágenes: `urlFor(img).width(w).height(h).url()`. Portable Text → HTML con `toHTML(fixPortableText(x))`.

## Convenciones

- Detalle estilo "editorial stone" (home, rutas/index, alojamiento/index, sobre-nosotros): paleta `stone-*`, serif `font-serif` (Fraunces), eyebrow `text-[11px] uppercase tracking-[0.3em]`.
- Detalle "card slate" (rutas/[slug], restaurantes/[slug], explorar lugar): tarjetas `bg-white rounded-2xl shadow-sm border border-slate-100`.
- Color `primary-*` definido en `tailwind.config.mjs` (azul). El rediseño editorial reciente migró a `stone`.
- **Honestidad**: las rutas son selecciones curadas de **Wikiloc**, NO verificadas/rodadas por el equipo. No afirmar lo contrario (ver historial git, commit 600fce5).

## Afiliación Stay22 (alojamiento)

- ID de afiliado (`aid`): **`udista`**. Centralizado en [src/lib/stay22.ts](src/lib/stay22.ts) (`STAY22_AID`).
- Mapa embebible: `https://www.stay22.com/embed/gm?aid=udista&lat=..&lng=..&maincolor=1c1917&campaign=..`. Helper `stay22EmbedUrl()`.
- Componente reutilizable [src/components/Stay22Map.astro](src/components/Stay22Map.astro). Variantes `editorial` y `card`. Lleva **nota de afiliación** debajo (transparencia) + aviso global en el Footer.
- `campaign` segmenta el tráfico en **Page Analytics** del hub Stay22 (p.ej. `alojamiento-{slug}`, `ruta-{slug}`, `home`). Hub: https://hub.stay22.com/en/pageanalytics
- Colocado en: home, alojamiento (index + detalle, centrado en el hotel), rutas/[slug], restaurantes/[slug], explorar/[categoria]/[lugar]. Sin coords usa centro de Xàtiva (`XATIVA_COORDS`).

## Notas / trampas

- **Páginas con filtros o query params en servidor NECESITAN `export const prerender = false;`** (si no, se prerenderizan estáticas y `searchParams` llega vacío). Ej.: `rutas/index.astro` (filtros difficulty/type) y `buscar.astro` (`?q=`).
- El buscador (`buscar.astro`) filtra **en memoria** normalizando acentos (no usa búsqueda de Sanity).
