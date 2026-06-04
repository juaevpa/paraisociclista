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
  if (opts.campaign) params.set('campaign', opts.campaign);
  if (opts.checkin) params.set('checkin', opts.checkin);
  if (opts.checkout) params.set('checkout', opts.checkout);

  return `https://www.stay22.com/embed/gm?${params.toString()}`;
}
