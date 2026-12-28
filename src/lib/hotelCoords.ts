// Coordenadas de los alojamientos, geocodificadas con OpenStreetMap (Nominatim)
// a partir de su dirección. Son un respaldo mientras el campo `location` esté
// vacío en Sanity: si un hotel tiene `location` en el CMS, manda el CMS.
// Precisión: establecimiento o calle (no portal exacto), suficiente para centrar
// el mapa de reservas y dar distancias aproximadas.

export interface LatLng {
  lat: number;
  lng: number;
}

const hotelCoords: Record<string, LatLng> = {
  'hotel-el-raco-de-la-pintora-adults-only': { lat: 39.0994, lng: -0.5399 },
  'hostal-restaurante-cafeteria-canonche': { lat: 39.0612, lng: -0.5426 },
  'albergue-entrenaranjos': { lat: 39.0423, lng: -0.4783 },
  'casa-rural-ca-sunsi': { lat: 39.0811, lng: -0.5946 },
  'apartamentos-rurales-fuente-de-marzo': { lat: 39.0007, lng: -0.6566 },
  'casa-y-cabana-del-lago': { lat: 39.0095, lng: -0.659 },
  'la-maga-rooms-hotel-2': { lat: 38.9857, lng: -0.5217 },
  'hotel-vernisa-xativa-2': { lat: 38.9912, lng: -0.5197 },
  'casa-aldomar-2': { lat: 38.9885, lng: -0.5166 },
  'casa-camino-al-castillo-2': { lat: 38.9862, lng: -0.5204 },
  'hotel-spa-real-villa-anayet-2': { lat: 38.9916, lng: -0.5214 },
  'las-coles-apartasuites-2': { lat: 38.9879, lng: -0.5199 },
  'casa-del-cigroner-2': { lat: 38.9873, lng: -0.5197 },
  'granja-escola-casablanca': { lat: 38.9837, lng: -0.5396 },
  'apartamento-camino-al-castillo': { lat: 38.9895, lng: -0.5156 },
  'casa-vacacional-san-joaquin-5': { lat: 38.9871, lng: -0.5178 },
  'la-moma-apartments': { lat: 38.9875, lng: -0.5218 },
  'gomez-rooms': { lat: 38.9867, lng: -0.5131 },
};

/** Puntos de referencia de Xàtiva (OpenStreetMap). */
export const XATIVA_POINTS = {
  centro: { lat: 38.9879, lng: -0.5199 }, // Plaça del Mercat
  estacion: { lat: 38.9922, lng: -0.5245 }, // Estación de tren
};

/** Coordenadas del alojamiento: las del CMS si existen; si no, las geocodificadas. */
export function hotelLocation(hotel: { slug?: { current?: string }; location?: LatLng | null }): LatLng | undefined {
  if (hotel?.location?.lat != null && hotel?.location?.lng != null) return hotel.location;
  const slug = hotel?.slug?.current;
  return slug ? hotelCoords[slug] : undefined;
}

/** Distancia en línea recta entre dos puntos, en metros (haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "unos 300 m" / "unos 4 km": redondeo honesto para coordenadas aproximadas. */
export function approxDistance(meters: number): string {
  if (meters < 150) return 'menos de 200 m';
  if (meters < 1000) return `unos ${Math.round(meters / 100) * 100} m`;
  if (meters < 10000) return `unos ${(Math.round(meters / 500) / 2).toLocaleString('es-ES')} km`;
  return `unos ${Math.round(meters / 1000)} km`;
}

/** Localidad a partir de la dirección postal ("…, 46800 Xàtiva, Valencia" → "Xàtiva"). */
export function localityFromAddress(address?: string): string | undefined {
  const m = address?.match(/\b\d{5}\s+([^,\d][^,]*)/);
  const town = m?.[1]?.trim();
  if (!town || /^valencia$/i.test(town)) return undefined;
  return town === 'Castelló' ? 'Castelló (Villanueva de Castellón)' : town;
}

/**
 * Fichas que no se listan ni se indexan: un área de servicio de la A-7 y un
 * alojamiento con valoración 1/5. Siguen accesibles por URL (no se rompen enlaces).
 */
export const HIDDEN_HOTELS = new Set(['area-de-servicio-gasaqui', 'naturjove-2']);

export type HotelZone = 'centro' | 'xativa' | 'comarca';

/** Zona del alojamiento: centro (<500 m de la Plaça del Mercat), resto de Xàtiva (<2,5 km) o comarca. */
export function hotelZone(hotel: { slug?: { current?: string }; location?: LatLng | null; address?: string }): HotelZone {
  const c = hotelLocation(hotel);
  if (c) {
    const d = distanceMeters(c, XATIVA_POINTS.centro);
    if (d <= 500) return 'centro';
    if (d < 2500) return 'xativa';
    return 'comarca';
  }
  return localityFromAddress(hotel.address) === 'Xàtiva' ? 'xativa' : 'comarca';
}

const ZONE_ORDER: Record<HotelZone, number> = { centro: 0, xativa: 1, comarca: 2 };

/** Orden útil para quien busca dormir en Xàtiva: zona primero, luego valoración. Sin las fichas ocultas. */
export function rankHotels<T extends { slug?: { current?: string }; rating?: number | null; location?: LatLng | null; address?: string }>(hotels: T[]): T[] {
  return hotels
    .filter((h) => !HIDDEN_HOTELS.has(h.slug?.current ?? ''))
    .map((h) => ({ h, z: ZONE_ORDER[hotelZone(h)], r: h.rating ?? 0 }))
    .sort((a, b) => a.z - b.z || b.r - a.r)
    .map((x) => x.h);
}
