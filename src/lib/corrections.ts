import tracks from '@/data/tracks.json';

// Correcciones sobre los datos de Sanity (desde este proyecto solo hay lectura).
// Si algún día se corrige el CMS, basta con borrar la entrada de aquí.

const slugOf = (doc: any): string | undefined => (typeof doc?.slug === 'string' ? doc.slug : doc?.slug?.current);

const block = (text: string, i = 0) => ({
  _type: 'block',
  _key: `correccion-${i}`,
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', _key: `correccion-${i}-0`, text, marks: [] }],
});

interface RouteFix {
  routeType?: { title: string; slug: string };
  description?: string[];
}

// Desde el 28/12/2026 cada ruta tiene trazado propio (scripts/make-tracks.mjs, mapa y GPX):
// la distancia y el desnivel salen de src/data/tracks.json, no de Sanity. La duración de
// Sanity correspondía a los tracks de Wikiloc anteriores y no se muestra.
const TRACKS = tracks as unknown as Record<string, { km: number; up: number; max: number; line: number[][]; marks: number[][] }>;
export const routeTrack = (slug?: string) => (slug ? TRACKS[slug] : undefined);

const ROUTES: Record<string, RouteFix> = {
  'vuelta-del-nispero': {
    routeType: { title: 'Carretera', slug: 'carretera' },
    description: [
      "De Xàtiva a la Marina y vuelta en una sola jornada. Sale por Benigànim y Castelló de Rugat hacia Oliva, sigue por Pego y Orba hasta Parcent y sube el Coll de Rates. Baja por Tàrbena a Callosa d'en Sarrià, el pueblo del níspero, y regresa por Benimantell, Benasau y Planes, con el puerto de Beniarrés para terminar.",
      'Son más de 200 km y muchos puertos: solo para ciclistas con mucho fondo y con el día entero por delante.',
    ],
  },
  'xativa-monduver-tavernes-de-la-valldigna': {
    description: [
      'Circular entre Xàtiva y la costa, rodeando el macizo del Mondúver. Por El Genovés y Barxeta llega a Simat de la Valldigna, sube a Barx y La Drova y baja hacia Gandia. Continúa junto al mar hasta la playa de Tavernes y vuelve por Tavernes, Benifairó y Simat.',
      'No sube a la cima del Mondúver. El tramo entre Barxeta y Simat se hace a la ida y a la vuelta.',
    ],
  },
  'xativa-valencia': {
    description: [
      'De Xàtiva a la Ciutat de les Arts i les Ciències de València, por Manuel, Villanueva de Castellón, Carcaixent, Alzira, Sueca, El Perelló y El Saler, y vuelta por el mismo camino.',
      'Es larga, pero casi no tiene desnivel. Hay tramos de carretera principal con tráfico, sobre todo entre Sueca y València. Si no quieres hacer los 152 km, puedes volver en tren desde València: la C-2 llega a Xàtiva y admite bicis.',
    ],
  },
  'xativa-navarres-villanueva-de-castellon': {
    description: [
      'Circular por la Canal de Navarrés y la Ribera Alta. Sube por Anna, Chella y Bolbaite hasta Navarrés, pasa a Sumacàrcer por la CV-580 y baja por Antella. La vuelta es llana, por Villanueva de Castellón y Manuel.',
    ],
  },
  'xativa-vent-del-benicadell': {
    description: [
      "Por la Vall d'Albaida hasta la sierra del Benicadell. Pasa por Benigànim, Quatretonda, Llutxent y Castelló de Rugat, sube desde Salem al puerto de Beniarrés y baja a Beniarrés, ya en el Comtat.",
      'Allí da la vuelta y sube el mismo puerto por la otra vertiente. Regresa por Beniatjar y Bellús, con la sierra a la espalda.',
    ],
  },
  'xativa-canal-navarres-sellent-xativa': {
    description: [
      'La más corta y suave de la selección. Va por Anna, Chella y Bolbaite hasta Navarrés, cruza a Sumacàrcer por la CV-580 y vuelve por Càrcer y Sellent. La única subida con entidad está a mitad de recorrido, entre Navarrés y Sumacàrcer.',
    ],
  },
};

export function fixRoute<T>(route: T): T {
  const slug = slugOf(route) ?? '';
  const fix = ROUTES[slug];
  const track = TRACKS[slug];
  if (!fix && !track) return route;
  const r: any = { ...(route as any) };
  if (track) {
    r.distance = Math.round(track.km);
    r.elevation = track.up;
    r.duration = null;
    r.gpxFile = `/gpx/${slug}.gpx`;
  }
  if (!r.routeType && fix?.routeType) r.routeType = { ...fix.routeType };
  if (fix?.description) r.description = fix.description.map((t, i) => block(t, i));
  return r;
}

// Webs de establecimientos que ya no existen (dominio caducado, suspendido o 404),
// comprobadas el 28/12/2026. '' = no se muestra el enlace.
const WEBSITES: Record<string, string> = {
  'albergue-entrenaranjos': '',
  'granja-escola-casablanca': '',
  'la-bodega-de-juanlu': '',
  'restaurante-sabores-de-paula-del-club-san-patricio': '',
  'restaurante-montsant': 'https://mont-sant.com/',
};

export function fixWebsite<T>(place: T): T {
  const slug = slugOf(place) ?? '';
  return slug in WEBSITES ? { ...(place as any), website: WEBSITES[slug] } : place;
}

// Párrafos del blog con datos falsos o que no se pueden demostrar: se sustituyen
// enteros. La clave es el comienzo del párrafo original.
const POSTS: Record<string, [startsWith: string, replacement: string][]> = {
  'las-5-mejores-rutas-ciclistas-de-xativa': [
    [
      'Elegir cinco rutas en Xàtiva',
      'Elegir cinco rutas en Xàtiva es como elegir cinco platos en una mesa valenciana: injusto, pero necesario. Estas cinco resumen bien la variedad de la zona. La idea es ir ampliando la lista con el tiempo.',
    ],
    [
      'Una de las rutas reina para escaladores',
      'Rodea la Serra del Mondúver (841 m): sube de Simat a Barx, baja hacia Gandia y vuelve junto al mar por la playa de Tavernes. Son unos 97 km y 1.050 m de desnivel. Barx es buen sitio para avituallarse.',
    ],
    [
      'Ruta llanera por excelencia',
      'La más llana: por la Ribera y la Albufera hasta la Ciutat de les Arts de València. Son unos 152 km de ida y vuelta, con tramos de carretera principal con tráfico. Si el viento o el calor aprietan, puedes volver en tren: la C-2 admite bicis.',
    ],
    [
      'Ruta circular de interior por carreteras tranquilas',
      'Ruta circular de interior que une la Canal de Navarrés con la Ribera Alta. Unos 64 km de dificultad moderada, con varios pueblos en ruta para parar a reponer.',
    ],
    [
      'Ruta clásica para cazadores de puertos',
      "La sierra del Benicadell (1.104 m) separa la Vall d'Albaida del Comtat, y esta ruta la cruza dos veces por el puerto de Beniarrés, una por cada vertiente. Unos 90 km y 1.550 m de desnivel. Beniatjar es buen sitio para reponer a la vuelta.",
    ],
    [
      'Ruta que recorre la comarca de La Costera',
      "La más larga y dura de las cinco: 205 km y unos 3.450 m de desnivel. Sale de Xàtiva hacia Benigànim, Oliva, Pego y Orba, sube el Coll de Rates, llega a Callosa d'en Sarrià, en la Marina, y vuelve por Benasau y Planes. No es una primera toma de contacto: exige mucho fondo y el día entero.",
    ],
    [
      'Todas las rutas están disponibles',
      'Todas las rutas tienen su mapa y su GPX para descargar en la sección Rutas de la web. La de Valencia es la más llana, aunque son 152 km; la de Navarrés es de dificultad moderada; Mondúver y Benicadell piden un nivel medio-alto, y la Vuelta del Níspero queda para ciclistas muy entrenados.',
    ],
  ],
  'xativa-el-nuevo-epicentro-del-ciclismo-profesional-en-la-comunidad-valenciana': [
    [
      'Durante años, cuando se hablaba',
      'Durante años, cuando se hablaba de ciclismo profesional en la Comunitat Valenciana se miraba casi exclusivamente hacia Calp y Altea. Los hoteles de la Marina siguen siendo la base de invierno de muchos equipos, pero no son el único sitio donde entrenar: Xàtiva tiene argumentos para ser una alternativa.',
    ],
    [
      'Xàtiva ha sido en distintas ediciones',
      'Xàtiva ha sido salida y meta de etapa en varias ediciones; la primera etapa de la que hay constancia es de 1942 y la ganó Salvador Molina.',
    ],
    [
      'Calpe y Altea llevan décadas',
      'Xàtiva no compite con Calp ni Altea en número de hoteles ni en servicios para equipos. Lo que ofrece es otra cosa: dormir en un centro histórico, comer arròs al forn y salir a rodar por carreteras de interior. Antes de reservar, pregunta al alojamiento dónde podrás guardar la bici.',
    ],
    ['Posibilidad de encadenar 4.000 m', ''],
  ],
  'bienvenidos-a-paraiso-ciclista': [
    ['Rutas seleccionadas de Wikiloc', 'Rutas por carretera desde Xàtiva, clasificadas por nivel, distancia y tipo.'],
    ['Mapas embed de Wikiloc', 'Mapa y GPX para descargar en cada ruta.'],
    [
      'Este proyecto recopila rutas interesantes de Wikiloc',
      'Este proyecto propone rutas en bici desde Xàtiva y las presenta con contexto local: por dónde pasan, qué distancia y desnivel tienen y dónde dormir o parar a comer.',
    ],
    ['Guías de alojamiento "bike friendly"', 'Guías de alojamiento en Xàtiva y comarca.'],
  ],
};

export function fixPost<T>(post: T): T {
  const slug = slugOf(post) ?? '';
  const fixes = POSTS[slug];
  const p: any = post;
  if (!fixes || !Array.isArray(p?.content)) return post;
  const pending = new Set(fixes.map(([from]) => from));
  const content = p.content.flatMap((b: any) => {
    const text = (b?.children ?? []).map((c: any) => c?.text ?? '').join('');
    const fix = fixes.find(([from]) => text.trimStart().startsWith(from));
    if (!fix) return [b];
    pending.delete(fix[0]);
    if (!fix[1]) return [];
    return [{ ...b, markDefs: [], children: [{ ...b.children[0], text: fix[1], marks: [] }] }];
  });
  // Si alguien edita el artículo en Sanity, el build avisa de que la corrección sobra.
  for (const from of pending) console.warn(`[corrections] ${slug}: no se encuentra "${from}"`);
  return { ...p, content };
}
