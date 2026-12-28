// Utilidades SEO compartidas por las páginas de detalle.

/** Convierte Portable Text de Sanity en texto plano (para meta description / JSON-LD). */
export function plainText(blocks: any, max = 160): string {
  if (!Array.isArray(blocks)) return '';
  const text = blocks
    .filter((b) => b?._type === 'block' && Array.isArray(b.children))
    .map((b) => b.children.map((c: any) => c?.text ?? '').join(''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

const SITE = 'https://paraisociclista.com';

/** BreadcrumbList JSON-LD. `url` relativa ("/rutas/") o absoluta. */
export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: new URL(it.url, SITE).href,
    })),
  };
}

const LOWER = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'en', 'al', 'a', 'i', 'da', 'dels']);

/**
 * Normaliza nombres importados en mayúsculas o minúsculas ("HOSTAL- RESTAURANTE- CAFETERIA, CANONCHE",
 * "la maga rooms hotel") a un formato título legible. Respeta nombres ya bien escritos.
 */
export function displayName(title: string): string {
  if (!title) return title;
  // Solo los guiones "sueltos" (con espacio) son separadores; "Granja-Escola" se respeta.
  const t = title.replace(/\s*-\s+|\s+-\s*/g, ' - ').replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
  const letters = t.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const upper = letters.replace(/[^A-ZÀ-Þ]/g, '').length;
  const allCaps = letters.length > 0 && upper / letters.length > 0.6;
  // "Hotel & spa real villa anayet": mayoría de palabras en minúscula → también se normaliza.
  const words = t.split(' ').filter((w) => /^[A-Za-zÀ-ÿ]/.test(w) && !LOWER.has(w.toLowerCase()));
  const lowerStart = words.filter((w) => w.charAt(0) === w.charAt(0).toLocaleLowerCase('es')).length;
  const allLower = letters.length > 0 && (upper === 0 || lowerStart / Math.max(words.length, 1) >= 0.5);
  // Palabras sueltas en mayúsculas (p.ej. "GASAQUI") en un nombre por lo demás correcto.
  const fixWord = (w: string, i: number) => {
    const lw = w.toLocaleLowerCase('es');
    if (i > 0 && LOWER.has(lw)) return lw;
    return lw.charAt(0).toLocaleUpperCase('es') + lw.slice(1);
  };
  if (allCaps || allLower) {
    return t.split(' ').map((w, i) => (w === '-' ? w : fixWord(w, i))).join(' ').replace(/ - /g, ' · ').replace(/ ·$/, '');
  }
  return t
    .split(' ')
    .map((w, i) => (w.length > 3 && w === w.toLocaleUpperCase('es') && /[A-ZÀ-Þ]/.test(w) ? fixWord(w, i) : w))
    .join(' ');
}

/** Color de dificultad a partir del slug/título (en Sanity el campo color está vacío). */
export function difficultyTone(d?: { slug?: any; title?: string; color?: string } | null): 'green' | 'yellow' | 'red' | null {
  if (!d) return null;
  if (d.color === 'green' || d.color === 'yellow' || d.color === 'red') return d.color;
  if (d.color === 'orange') return 'red';
  const key = `${typeof d.slug === 'string' ? d.slug : d.slug?.current ?? ''} ${d.title ?? ''}`.toLowerCase();
  if (/f[aá]cil/.test(key)) return 'green';
  if (/moderad|media/.test(key)) return 'yellow';
  if (/dif[ií]cil|exigente|experto/.test(key)) return 'red';
  return null;
}

/**
 * Duración solo si es verosímil. Las importadas de WordPress tienen errores
 * (150 km en 3:00 = 50 km/h). Se ocultan si implican más de 30 km/h de media.
 */
export function plausibleDuration(distanceKm?: number, duration?: string): string | null {
  if (!duration) return null;
  const m = duration.match(/^(\d{1,2}):(\d{2})$/);
  if (!m || !distanceKm) return duration || null;
  const hours = Number(m[1]) + Number(m[2]) / 60;
  if (hours <= 0 || distanceKm / hours > 30) return null;
  return `${m[1]} h ${m[2]} min`;
}

/** Id de Wikiloc a partir del HTML del embed (…embedv2.do?id=678691…). */
export function wikilocId(embed?: string): string | null {
  const m = embed?.match(/[?&]id=(\d+)/);
  return m ? m[1] : null;
}
