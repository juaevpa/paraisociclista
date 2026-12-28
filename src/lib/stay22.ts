// Integración de afiliación con Stay22 (https://hub.stay22.com)
// El "aid" es el ID de afiliado: las reservas hechas a través de los mapas
// embebidos se atribuyen a esta cuenta. Centralizado aquí para no repetirlo.
export const STAY22_AID = 'udista';

// Centro de Xàtiva. Se usa como ubicación por defecto cuando un contenido
// (ruta, restaurante, lugar) no tiene coordenadas propias.
export const XATIVA_COORDS = { lat: 38.9866, lng: -0.516 };

// Color de los botones del widget (sin '#'). Coincide con stone-900 del tema.
const DEFAULT_MAINCOLOR = '1c1917';

export interface Stay22Options {
  /** Latitud del punto a centrar (junto con lng, tiene prioridad sobre address). */
  lat?: number;
  /** Longitud del punto a centrar. */
  lng?: number;
  /** Dirección textual como alternativa a lat/lng. */
  address?: string;
  /** Etiqueta para segmentar tráfico en Page Analytics del hub. */
  campaign?: string;
  /** Color de los botones del widget en hex sin '#'. */
  maincolor?: string;
  /** Fecha de entrada (YYYY-MM-DD). */
  checkin?: string;
  /** Fecha de salida (YYYY-MM-DD). */
  checkout?: string;
  /** Zoom del mapa (1-18; Stay22 usa 16 por defecto, demasiado cerca para ver la comarca). */
  zoom?: number;
}

/**
 * Stay22 parte las campañas por el guion: `campaign=ruta-xativa-valencia` aparece
 * en los informes como "ruta", "xativa" y "valencia". Se normaliza a guion bajo
 * para que cada página sea una única etiqueta (p. ej. `ruta_xativa_valencia`).
 * https://dev.stay22.com/docs/allez/parameters
 */
export function stay22Campaign(campaign: string): string {
  return campaign.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

/**
 * Construye la URL del mapa embebible de Stay22 con el ID de afiliado aplicado.
 * Si no se pasan coordenadas ni dirección, cae al centro de Xàtiva.
 */
export function stay22EmbedUrl(opts: Stay22Options = {}): string {
  const params = new URLSearchParams();
  params.set('aid', STAY22_AID);

  if (opts.lat != null && opts.lng != null) {
    params.set('lat', String(opts.lat));
    params.set('lng', String(opts.lng));
  } else if (opts.address) {
    params.set('address', opts.address);
  } else {
    params.set('lat', String(XATIVA_COORDS.lat));
    params.set('lng', String(XATIVA_COORDS.lng));
  }

  params.set('maincolor', opts.maincolor ?? DEFAULT_MAINCOLOR);
  // Idioma del widget igual al de la web. La moneda se deja en automático (visitantes extranjeros).
  params.set('ljs', 'es');
  params.set('zoom', String(opts.zoom ?? 13));
  if (opts.campaign) params.set('campaign', stay22Campaign(opts.campaign));
  if (opts.checkin) params.set('checkin', opts.checkin);
  if (opts.checkout) params.set('checkout', opts.checkout);

  return `https://www.stay22.com/embed/gm?${params.toString()}`;
}

// Alojamientos para los que la búsqueda por nombre de Stay22 abre OTRO alojamiento
// en Booking (comprobado a mano). Para ellos se enlaza la búsqueda de la zona sin
// nombre, para no mandar al usuario a un sitio equivocado.
const UNRELIABLE_HOTELNAMES = new Set(['casa vacacional san joaquín 5', 'la pausa refugio']);

export interface Stay22LinkOptions {
  /** Nombre del alojamiento concreto (Stay22 lo busca por similitud en Booking, Expedia…). */
  hotelname?: string;
  /** Dirección o ciudad. Da contexto a `hotelname`; sin él, es una búsqueda genérica de la zona. */
  address?: string;
  lat?: number;
  lng?: number;
  campaign?: string;
  lang?: 'es' | 'en';
}

/**
 * Enlace de afiliado directo ("Allez") para botones y enlaces de texto.
 * `/allez/roam` elige el proveedor (Booking, Expedia, Hotels.com…) con mejor
 * conversión para cada usuario. Con `hotelname` + `address` abre la ficha de ese
 * alojamiento; si no lo encuentra, cae a los resultados de la zona.
 * https://dev.stay22.com/docs/allez
 */
export function stay22LinkUrl(opts: Stay22LinkOptions = {}): string {
  const params = new URLSearchParams();
  params.set('aid', STAY22_AID);

  if (opts.hotelname && !UNRELIABLE_HOTELNAMES.has(opts.hotelname.trim().toLowerCase())) {
    params.set('hotelname', opts.hotelname);
  }
  if (opts.address) params.set('address', opts.address);
  if (opts.lat != null && opts.lng != null) {
    params.set('lat', String(opts.lat));
    params.set('lng', String(opts.lng));
  } else if (!opts.address) {
    params.set('address', 'Xàtiva, Valencia, España');
  }
  params.set('lang', opts.lang ?? 'es');
  if (opts.campaign) params.set('campaign', stay22Campaign(opts.campaign));

  return `https://www.stay22.com/allez/roam?${params.toString()}`;
}

/**
 * Enlace de afiliado a actividades y visitas guiadas (GetYourGuide vía Stay22).
 * https://dev.stay22.com/docs/allez/providers
 */
export function stay22ActivitiesUrl(opts: { address?: string; campaign?: string } = {}): string {
  const params = new URLSearchParams();
  params.set('aid', STAY22_AID);
  params.set('address', opts.address ?? 'Xàtiva');
  if (opts.campaign) params.set('campaign', stay22Campaign(opts.campaign));
  return `https://www.stay22.com/allez/getyourguide?${params.toString()}`;
}
