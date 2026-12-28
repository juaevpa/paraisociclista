// Utilidades de las guías SEO (qué ver, dónde comer, alojamiento por zona/tipo,
// rutas por dificultad, escapada). Todo se calcula en build a partir de Sanity:
// no hay datos inventados (horarios, precios, servicios) en estas funciones.
import { sanityClient } from '@/lib/sanity';
import { fixRoute } from '@/lib/corrections';
import {
  hotelLocation,
  distanceMeters,
  localityFromAddress,
  XATIVA_POINTS,
  type LatLng,
} from '@/lib/hotelCoords';

export const SITE_URL = 'https://paraisociclista.com';

/** Castell de Xàtiva (OpenStreetMap). */
export const CASTLE_POINT: LatLng = { lat: 38.9828, lng: -0.5186 };

/** Radio que se considera "Xàtiva ciudad" (desde la Plaça del Mercat). */
export const IN_TOWN_METERS = 2500;

/** Alojamientos que nunca se listan: área de servicio de la A-7 y valoración 1. */
export const EXCLUDED_HOTELS = ['area-de-servicio-gasaqui', 'naturjove-2'];

// Respaldo de coordenadas para alojamientos que aún no están en hotelCoords.ts.
// - hotel-mont-sant-2: mismo complejo que el restaurante MontSant (Subida al
//   Castillo 35A), cuyas coordenadas sí están en Sanity.
// - millor-vista-rooms: Carrer Menor Costa (= Menor Cuesta), misma calle que
//   Casa Camino al Castillo; precisión de calle.
const EXTRA_HOTEL_COORDS: Record<string, LatLng> = {
  'hotel-mont-sant-2': { lat: 38.9851, lng: -0.5163 },
  'millor-vista-rooms': { lat: 38.9862, lng: -0.5204 },
};

// Códigos postales sin nombre de localidad en la dirección.
const POSTCODE_LOCALITY: Record<string, string> = {
  '46820': 'Anna',
  '46894': 'Genovés',
};

/** Localidad: la de la dirección o, si falta, la del código postal. */
export function hotelLocality(address?: string): string | undefined {
  const fromAddress = localityFromAddress(address);
  if (fromAddress) return fromAddress;
  const cp = address?.match(/\b(46\d{3})\b/)?.[1];
  return cp ? POSTCODE_LOCALITY[cp] : undefined;
}

/** "Llanera de Ranes" → "llanera-de-ranes"; "Xàtiva" → "xativa". */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Preposiciones y conjunciones: siempre en minúscula (salvo al inicio).
const CONNECTORS = new Set(['de', 'del', 'dels', 'y', 'e', 'en', 'al', 'a', 'i', 'o', 'by']);
// Artículos: en minúscula solo tras preposición ("de la Pintora"); si no, "El Racó".
const ARTICLES = new Set(['el', 'la', 'las', 'los', 'les', 'els']);

function recaseWord(word: string, first: boolean, prev?: string): string {
  if (!word) return word;
  const letters = word.replace(/[^\p{L}]/gu, '');
  const lower = word.toLowerCase();
  if (!first && CONNECTORS.has(lower)) return lower;
  if (!first && ARTICLES.has(lower) && prev && CONNECTORS.has(prev.toLowerCase())) return lower;
  // Respeta mayúsculas internas intencionadas (MontSant, BlackPork, Al-garabía).
  const isUpper = letters.length > 1 && letters === letters.toUpperCase();
  const isLower = letters === letters.toLowerCase();
  if (!isUpper && !isLower) return word;
  // Capitaliza cada parte de compuestos con guion (Granja-Escola).
  return lower
    .split('-')
    .map((part) => part.replace(/\p{L}/u, (c) => c.toUpperCase()))
    .join('-');
}

/**
 * Nombre de establecimiento en formato título razonable:
 * "HOSTAL- RESTAURANTE- CAFETERIA, CANONCHE" → "Hostal - Restaurante - Cafeteria, Canonche";
 * "la maga rooms hotel" → "La Maga Rooms Hotel"; "GRANJA-ESCOLA CASABLANCA" → "Granja-Escola Casablanca".
 */
export function displayName(title?: string): string {
  if (!title) return '';
  const spaced = title
    .replace(/\s*-\s+|\s+-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = spaced.split(' ');
  return words
    .map((w, i) => recaseWord(w, i === 0, words[i - 1]))
    .join(' ')
    .replace(/\bx[aà]tiva\b/giu, 'Xàtiva');
}

export interface Crumb {
  name: string;
  url: string;
}

/** BreadcrumbList JSON-LD con URLs absolutas. `url` es la ruta interna ("/rutas/"). */
export function breadcrumbLd(items: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function absoluteUrl(path: string): string {
  return path.startsWith('http') ? path : `${SITE_URL}${path}`;
}

/** ItemList JSON-LD (solo nombre + URL: sin valoraciones agregadas). */
export function itemListLd(name: string, items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      url: absoluteUrl(item.url),
    })),
  };
}

export function faqLd(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

/** Media de coordenadas (para centrar un mapa en un grupo de puntos). */
export function centroid(points: (LatLng | undefined)[]): LatLng | undefined {
  const valid = points.filter((p): p is LatLng => !!p);
  if (!valid.length) return undefined;
  return {
    lat: Number((valid.reduce((s, p) => s + p.lat, 0) / valid.length).toFixed(4)),
    lng: Number((valid.reduce((s, p) => s + p.lng, 0) / valid.length).toFixed(4)),
  };
}

/** "€", "€€"… o cadena vacía si no hay dato. */
export function priceSymbols(level?: number | null): string {
  return level ? '€'.repeat(level) : '';
}

/** Valoración con coma decimal: 4.5 → "4,5". */
export function formatRating(rating?: number | null): string {
  return rating != null ? rating.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '';
}

// ---------------------------------------------------------------------------
// Alojamientos
// ---------------------------------------------------------------------------

export type HotelKind = 'hotel' | 'apartamento' | 'otro';

export interface GuideHotel {
  _id: string;
  title: string;
  name: string;
  slug: string;
  url: string;
  rating: number | null;
  address?: string;
  coords?: LatLng;
  locality?: string;
  localitySlug?: string;
  toCentre?: number;
  toStation?: number;
  toCastle?: number;
  inTown: boolean;
  kind: HotelKind;
}

export function hotelKind(title: string): HotelKind {
  if (/apartament|apartasuites|apartments|casa vacacional/i.test(title)) return 'apartamento';
  if (/hotel|hostal/i.test(title)) return 'hotel';
  return 'otro';
}

/** Todos los alojamientos (sin los excluidos), con coordenadas, localidad y distancias. */
export async function loadHotels(): Promise<GuideHotel[]> {
  const raw = await sanityClient.fetch(
    `*[_type == "hotel" && defined(slug.current)] { _id, title, slug, rating, address, location }`
  );
  return raw
    .filter((h: any) => !EXCLUDED_HOTELS.includes(h.slug.current))
    .map((h: any): GuideHotel => {
      const slug = h.slug.current;
      const coords = hotelLocation(h) ?? EXTRA_HOTEL_COORDS[slug];
      const toCentre = coords ? distanceMeters(coords, XATIVA_POINTS.centro) : undefined;
      const locality = hotelLocality(h.address);
      return {
        _id: h._id,
        title: h.title,
        name: displayName(h.title),
        slug,
        url: `/alojamiento/${slug}/`,
        rating: h.rating ?? null,
        address: h.address,
        coords,
        locality,
        localitySlug: locality ? slugify(locality) : undefined,
        toCentre,
        toStation: coords ? distanceMeters(coords, XATIVA_POINTS.estacion) : undefined,
        toCastle: coords ? distanceMeters(coords, CASTLE_POINT) : undefined,
        inTown: toCentre != null ? toCentre <= IN_TOWN_METERS : locality === 'Xàtiva',
        kind: hotelKind(h.title),
      };
    });
}

/** Los más cercanos a un punto, con valoración ≥ minRating (sin valorar = fuera). */
export function nearestHotels(hotels: GuideHotel[], key: 'toCastle' | 'toCentre' | 'toStation', limit: number, minRating = 4) {
  return hotels
    .filter((h) => h[key] != null && h.rating != null && h.rating >= minRating)
    .sort((a, b) => (a[key] as number) - (b[key] as number))
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Restaurantes
// ---------------------------------------------------------------------------

export interface GuideRestaurant {
  _id: string;
  name: string;
  slug: string;
  url: string;
  rating: number | null;
  priceLevel: number | null;
  address?: string;
  coords?: LatLng;
  toCentre?: number;
  zone: string;
}

/** Zonas de restaurantes, asignadas por la dirección. La última es el cajón. */
export const RESTAURANT_ZONES: { id: string; title: string; text: string; match?: RegExp }[] = [
  {
    id: 'mercat',
    title: 'Plaça del Mercat y alrededores',
    text: 'El corazón del casco antiguo y sus calles vecinas. La zona más cómoda si te alojas en el centro.',
    match: /pla[çc]a del mercat|botigues|portal del lle[oó]|joan baptista trobat/i,
  },
  {
    id: 'reina-albereda',
    title: 'Carrer de la Reina y Albereda Jaume I',
    text: 'El eje de la Albereda y el Carrer de la Reina, entre el casco antiguo y la parte nueva, camino de la estación.',
    match: /carrer de la reina|albereda|alameda|hort de l'almunia|ab[uú] masaifa/i,
  },
  {
    id: 'selgas-carme',
    title: 'Av. de Selgas y el Carme',
    text: 'Al este del centro, en torno a la Avenida de Selgas, la Baixada del Carme y el Portal de València.',
    match: /selgas|carme\b|murta|portal valencia/i,
  },
  {
    id: 'castillo',
    title: 'Subida al Castillo',
    text: 'En la cuesta que sube al castillo: buena opción para comer antes o después de la visita. La subida es empinada.',
    match: /subida al castillo/i,
  },
  {
    id: 'otras',
    title: 'Otras zonas',
    text: 'Restaurantes repartidos por el resto de la ciudad y las afueras.',
  },
];

export function restaurantZone(address?: string): string {
  const zone = RESTAURANT_ZONES.find((z) => z.match && address && z.match.test(address));
  return zone?.id ?? 'otras';
}

export async function loadRestaurants(): Promise<GuideRestaurant[]> {
  const raw = await sanityClient.fetch(
    `*[_type == "restaurant" && defined(slug.current)] { _id, title, slug, rating, priceLevel, address, location }`
  );
  return raw.map((r: any): GuideRestaurant => {
    const coords = r.location?.lat != null ? { lat: r.location.lat, lng: r.location.lng } : undefined;
    return {
      _id: r._id,
      name: displayName(r.title),
      slug: r.slug.current,
      url: `/restaurantes/${r.slug.current}/`,
      rating: r.rating ?? null,
      priceLevel: r.priceLevel ?? null,
      address: r.address,
      coords,
      toCentre: coords ? distanceMeters(coords, XATIVA_POINTS.centro) : undefined,
      zone: restaurantZone(r.address),
    };
  });
}

/** Ganesh es el único que se declara vegetariano/vegano en su propio nombre. */
export function isVegetarian(r: { slug: string; name: string }): boolean {
  return /vegetarian|vegana/i.test(r.name);
}

// ---------------------------------------------------------------------------
// Lugares (explorar) y rutas
// ---------------------------------------------------------------------------

export interface GuidePlace {
  _id: string;
  title: string;
  slug: string;
  category: string;
  categoryTitle: string;
  excerpt?: string;
  mainImage?: any;
  url: string;
}

export async function loadPlaces(): Promise<GuidePlace[]> {
  const raw = await sanityClient.fetch(
    `*[_type == "explorePlace" && defined(slug.current) && defined(category->slug.current)] | order(title asc) {
      _id, title, slug, excerpt, mainImage,
      "category": category->slug.current,
      "categoryTitle": category->title
    }`
  );
  return raw.map((p: any) => ({
    ...p,
    slug: p.slug.current,
    url: `/explorar/${p.category}/${p.slug.current}/`,
  }));
}

export const DIFFICULTY_LEVELS: Record<string, { title: string; plural: string; pageTitle: string; intro: string }> = {
  facil: {
    title: 'Fácil',
    plural: 'fáciles',
    pageTitle: 'Rutas en bici fáciles desde Xàtiva',
    intro: 'Recorridos marcados como fáciles en la selección: menos kilómetros y perfiles más amables para una primera salida por la comarca.',
  },
  moderada: {
    title: 'Moderada',
    plural: 'de dificultad moderada',
    pageTitle: 'Rutas en bici de dificultad moderada desde Xàtiva',
    intro: 'Rutas de media distancia para quien ya rueda con cierta regularidad y quiere conocer los valles y puertos cercanos.',
  },
  dificil: {
    title: 'Difícil',
    plural: 'difíciles',
    pageTitle: 'Rutas en bici difíciles desde Xàtiva',
    intro: 'Las salidas largas de la selección: muchos kilómetros y jornadas exigentes, pensadas para ciclistas con fondo.',
  },
};

export interface GuideRoute {
  _id: string;
  title: string;
  slug: string;
  url: string;
  distance?: number;
  elevation?: number;
  difficulty?: string;
  difficultyTitle?: string;
  routeType?: string;
  routeTypeTitle?: string;
  description?: any;
  mainImage?: any;
}

/** Rutas sin duración ni desnivel (no son fiables / están vacíos). */
export async function loadRoutes(): Promise<GuideRoute[]> {
  const raw = await sanityClient.fetch(
    `*[_type == "route" && defined(slug.current)] | order(distance asc) {
      _id, title, slug, distance, description, mainImage,
      "difficulty": difficulty->slug.current,
      "difficultyTitle": difficulty->title,
      "routeType": routeType->slug.current,
      "routeTypeTitle": routeType->title
    }`
  );
  return raw.map((r: any) => {
    // routeType llega como slug suelto en esta consulta; la corrección lo da como objeto.
    const fixed: any = fixRoute(r);
    const type = fixed.routeType;
    return {
      ...fixed,
      slug: r.slug.current,
      url: `/rutas/${r.slug.current}/`,
      routeType: typeof type === 'object' ? type?.slug : type,
      routeTypeTitle: r.routeTypeTitle ?? (typeof type === 'object' ? type?.title : undefined),
    };
  });
}

/** "56 km" / "84,5 km". */
export function formatKm(km?: number): string {
  return km != null ? `${km.toLocaleString('es-ES')} km` : '';
}
