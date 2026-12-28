// Correcciones sobre los datos de Sanity (desde este proyecto solo hay lectura).
// Si algún día se corrige el CMS, basta con borrar la entrada de aquí.

const slugOf = (doc: any): string | undefined => (typeof doc?.slug === 'string' ? doc.slug : doc?.slug?.current);

const block = (text: string) => ({
  _type: 'block',
  _key: 'correccion',
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', _key: 'correccion-0', text, marks: [] }],
});

interface RouteFix {
  /** Desnivel positivo (m) del track en Wikiloc, redondeado. Solo si la distancia del track coincide. */
  elevation?: number;
  routeType?: { title: string; slug: string };
  description?: string;
}

// Desniveles leídos en el mapa de Wikiloc de cada ruta el 28/12/2026 (redondeados).
const ROUTES: Record<string, RouteFix> = {
  'vuelta-del-nispero': {
    elevation: 3100,
    routeType: { title: 'Carretera', slug: 'carretera' },
    description:
      "De Xàtiva a la Marina en una sola jornada: por Benigànim, Oliva, Pego y Orba hasta el Coll de Rates, y de ahí a Callosa d'en Sarrià, el pueblo del níspero. Son 182 km y unos 3.100 m de desnivel según el track de Wikiloc: solo para ciclistas con mucho fondo y con el día entero por delante.",
  },
  'xativa-monduver-tavernes-de-la-valldigna': { elevation: 1610 },
  'xativa-navarres-villanueva-de-castellon': { elevation: 650 },
  'xativa-vent-del-benicadell': { elevation: 1760 },
  'xativa-valencia': { elevation: 260 },
  'xativa-canal-navarres-sellent-xativa': { elevation: 465 },
};

export function fixRoute<T>(route: T): T {
  const fix = ROUTES[slugOf(route) ?? ''];
  if (!fix) return route;
  const r: any = { ...(route as any) };
  if (!r.elevation && fix.elevation) r.elevation = fix.elevation;
  if (!r.routeType && fix.routeType) r.routeType = { ...fix.routeType };
  if (fix.description) r.description = [block(fix.description)];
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
      'Ruta que recorre la comarca de La Costera',
      "La más larga y dura de las cinco: 182 km y unos 3.100 m de desnivel según el track de Wikiloc. Sale de Xàtiva hacia Benigànim, Oliva, Pego y Orba, sube el Coll de Rates y llega a Callosa d'en Sarrià, en la Marina. No es una primera toma de contacto: exige mucho fondo y el día entero.",
    ],
    [
      'Todas las rutas están disponibles',
      'Todas las rutas tienen su mapa de Wikiloc en la sección Rutas de la web. La de Valencia es la más llana, aunque son 150 km; la de Navarrés es de dificultad moderada; Mondúver y Benicadell piden un nivel medio-alto, y la Vuelta del Níspero queda para ciclistas muy entrenados.',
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
