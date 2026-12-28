// Genera los trazados propios de las rutas (NO se ejecuta en el build).
// Uso: node scripts/make-tracks.mjs
// Calcula cada recorrido por carretera con BRouter (datos OpenStreetMap, ODbL)
// pasando por los puntos de WAYPOINTS y escribe:
//   public/gpx/{slug}.gpx     track descargable
//   src/data/tracks.json      línea simplificada, distancia, desnivel y firme
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const START = [-0.5262, 38.9915]; // calzada junto a la estación de Xàtiva
export const ROUTES = {
  'xativa-vent-del-benicadell': { name: 'Xàtiva - Vent del Benicadell', via: ['El Genovés', 'Benigànim', 'Quatretonda', 'Llutxent', 'Castelló de Rugat', 'Salem', 'Beniarrés', 'Salem', 'Beniatjar', 'Bellús'] },
  'xativa-monduver-tavernes-de-la-valldigna': { name: 'Xàtiva - Mondúver - Tavernes de la Valldigna', via: ['El Genovés', 'Barxeta', 'Simat de la Valldigna', 'Barx', 'La Drova', 'Gandia', 'Tavernes de la Valldigna', 'Benifairó de la Valldigna', 'Simat de la Valldigna', 'Barxeta', 'El Genovés'] },
  'xativa-valencia': { name: 'Xàtiva - València', via: ['Manuel', 'Villanueva de Castellón', 'Carcaixent', 'Alzira', 'Sueca', 'El Perelló, Sueca', 'El Saler, València', 'Pinedo, València', [-0.3515, 39.4560], 'Pinedo, València', 'El Saler, València', 'El Perelló, Sueca', 'Sueca', 'Alzira', 'Carcaixent', 'Villanueva de Castellón', 'Manuel'] },
  'xativa-navarres-villanueva-de-castellon': { name: 'Xàtiva - Navarrés - Villanueva de Castellón', via: ['Anna', 'Chella', 'Bolbaite', 'Navarrés', 'Sumacàrcer', 'Antella', 'Villanueva de Castellón', 'Manuel'] },
  'vuelta-del-nispero': { name: 'Vuelta del Níspero', via: ['El Genovés', 'Benigànim', 'Castelló de Rugat', 'Oliva', 'Pego', 'Orba', 'Parcent', 'Tàrbena', "Callosa d'en Sarrià", 'Benimantell', 'Benasau', 'Planes', 'Beniarrés', 'Salem', 'Bellús'] },
  'xativa-canal-navarres-sellent-xativa': { name: 'Xàtiva - Canal de Navarrés - Sellent', via: ['Anna', 'Chella', 'Bolbaite', 'Navarrés', 'Sumacàrcer', 'Càrcer', 'Sellent'] },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cache = {};
async function place(q) {
  if (cache[q]) return cache[q];
  const u = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=es&viewbox=-1.2,39.6,0.3,38.4&bounded=1&q=' + encodeURIComponent(q);
  const r = await (await fetch(u, { headers: { 'User-Agent': 'local-guide-tracks' } })).json();
  if (!r[0]) throw new Error('sin coordenadas: ' + q);
  await sleep(1100);
  return (cache[q] = [Number(r[0].lon), Number(r[0].lat), r[0].display_name]);
}
const R = 6371000, rad = Math.PI / 180;
const dist = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin((b[1] - a[1]) * rad / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((b[0] - a[0]) * rad / 2) ** 2));
// Quita los "entra y sal por la misma calle" que aparecen al pasar por el centro de un pueblo.
function dropSpurs(p) {
  let removed = 0;
  for (let i = 1; i < p.length - 1; i++) {
    let k = 0, d = 0;
    while (i - k - 1 >= 0 && i + k + 1 < p.length && dist(p[i - k - 1], p[i + k + 1]) < 3) { d += dist(p[i - k], p[i - k - 1]); k++; }
    if (k && d < 2500) { p.splice(i - k + 1, 2 * k); removed += 2 * d; i = Math.max(0, i - k - 1); }
  }
  return removed;
}
function simplify(p, tol) { // Douglas-Peucker en metros
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const st = [[0, p.length - 1]]; const kx = Math.cos(39 * rad) * 111320, ky = 110540;
  while (st.length) {
    const [a, b] = st.pop(); let m = 0, mi = 0;
    const ax = p[a][0] * kx, ay = p[a][1] * ky, dx = p[b][0] * kx - ax, dy = p[b][1] * ky - ay, L = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const x = p[i][0] * kx - ax, y = p[i][1] * ky - ay; const t = L ? Math.max(0, Math.min(1, (x * dx + y * dy) / L)) : 0;
      const d = Math.hypot(x - t * dx, y - t * dy); if (d > m) { m = d; mi = i; }
    }
    if (m > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
function climb(p) { // suma de subidas con umbral de 10 m para no contar el ruido del modelo del terreno
  let up = 0, ref = p[0][2];
  for (const q of p) { if (q[2] > ref + 10) { up += q[2] - ref; ref = q[2]; } else if (q[2] < ref) ref = q[2]; }
  return up;
}
// Perfil "fastbike" de BRouter con los caminos, sendas y firmes sin asfaltar casi prohibidos.
async function uploadProfile() {
  let t = await (await fetch('https://raw.githubusercontent.com/abrensch/brouter/master/misc/profiles2/fastbike.brf')).text();
  const rep = (a, b) => { if (!t.includes(a)) throw new Error('el perfil de BRouter ha cambiado: ' + a); t = t.replace(a, b); };
  t = t.replace(/^\s*or cycleway:both:oneway=no\|-1\s*\n/m, ''); // etiqueta que el servidor público aún no conoce
  rep('switch    highway=unclassified                      switch isunpaved 10 1.1', 'switch    highway=unclassified                      switch isunpaved 80 1.2');
  rep('switch    highway=service                           switch isunpaved 10 1.2', 'switch    highway=service                           switch isunpaved 80 2.5');
  rep('switch    isresidentialorliving                     switch isunpaved 10 1.2', 'switch    isresidentialorliving                     switch isunpaved 80 1.3');
  rep('switch    highway=pedestrian                        switch hascycleway 1.3 5', 'switch    highway=pedestrian                        20');
  rep('switch or highway=track or highway=road or highway=path highway=footway', 'switch or highway=track or highway=path highway=footway 80\n  switch or highway=road or highway=path highway=footway');
  const r = await (await fetch('https://brouter.de/brouter/profile', { method: 'POST', body: t })).json();
  if (r.error || !r.profileid) throw new Error('perfil: ' + JSON.stringify(r));
  return r.profileid;
}
const profile = await uploadProfile();
async function leg(a, b) {
  const u = `https://brouter.de/brouter?lonlats=${a[0].toFixed(5)},${a[1].toFixed(5)}|${b[0].toFixed(5)},${b[1].toFixed(5)}&profile=${profile}&alternativeidx=0&format=geojson`;
  for (let i = 0; i < 4; i++) {
    let r, t; try { r = await fetch(u, { signal: AbortSignal.timeout(25000) }); t = await r.text(); } catch (e) { r = { ok: false }; t = String(e); } await sleep(700);
    if (r.ok) return JSON.parse(t).features[0];
    if (i === 3) throw new Error(t); await sleep(4000);
  }
}
const out = {};
mkdirSync('public/gpx', { recursive: true }); mkdirSync('src/data', { recursive: true });
const only = process.argv[2];
for (const [slug, { name, via }] of Object.entries(ROUTES)) {
  if (only && only !== slug) continue;
  const pts = [START]; for (const v of via) pts.push(typeof v === 'string' ? await place(v) : v); pts.push(START);
  const p = [], msgs = [];
  for (let i = 1; i < pts.length; i++) {
    const f = await leg(pts[i - 1], pts[i]);
    p.push(...f.geometry.coordinates.slice(p.length ? 1 : 0)); msgs.push(...f.properties.messages.slice(1));
  }
  const by = {}; let bad = [];
  for (const m of msgs) {
    const t = m[9], d = Number(m[3]); const hw = t.match(/highway=(\S+)/)?.[1] ?? '?', sf = t.match(/surface=(\S+)/)?.[1] ?? '';
    by[hw] = (by[hw] ?? 0) + d;
    if (/track|path|footway|steps|motorway|trunk/.test(hw) || /gravel|dirt|ground|unpaved|compacted|earth|sand/.test(sf)) bad.push([d, hw, sf, m[1] / 1e6, m[0] / 1e6]);
  }
  const cut = dropSpurs(p);
  let L = 0; const marks = []; const step = 10;
  for (let i = 1; i < p.length; i++) {
    L += dist(p[i - 1], p[i]);
    if (L / 1000 >= (marks.length + 1) * step) marks.push([(marks.length + 1) * step, Number(p[i][1].toFixed(5)), Number(p[i][0].toFixed(5))]);
  }
  const s = simplify(p, 12);
  out[slug] = { km: Math.round(L / 100) / 10, up: Math.round(climb(p) / 10) * 10, max: Math.round(Math.max(...p.map((q) => q[2]))), marks, line: s.map((q) => [Number(q[1].toFixed(5)), Number(q[0].toFixed(5))]) };
  console.log('\n##', slug, out[slug].km, 'km', out[slug].up, 'm, cima', out[slug].max, 'pts', p.length, s.length, 'recortado', Math.round(cut));
  console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / 1000).toFixed(1)).join(', '));
  console.log('dudosos:', bad.sort((a, b) => b[0] - a[0]).slice(0, 12).map((b) => b.join(' ')).join(' | '), '| total', bad.reduce((a, b) => a + b[0], 0));
  const esc = (t) => t.replace(/&/g, '&amp;');
  writeFileSync(`public/gpx/${slug}.gpx`, `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Paraíso Ciclista" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(name)}</name><desc>Trazado propuesto por Paraíso Ciclista, calculado por carretera con BRouter. No está rodado: comprueba el recorrido antes de salir.</desc><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright><link href="https://paraisociclista.com/rutas/${slug}/"/></metadata>\n<trk><name>${esc(name)}</name><type>cycling</type><trkseg>\n${p.map((q) => `<trkpt lat="${q[1].toFixed(6)}" lon="${q[0].toFixed(6)}"><ele>${q[2].toFixed(1)}</ele></trkpt>`).join('\n')}\n</trkseg></trk>\n</gpx>\n`);
  await sleep(1500);
}
for (const [k, v] of Object.entries(cache)) console.log(k, v[1].toFixed(4), v[0].toFixed(4), v[2].slice(0, 70));
const prev = only && existsSync('src/data/tracks.json') ? JSON.parse(readFileSync('src/data/tracks.json', 'utf8')) : {};
writeFileSync('src/data/tracks.json', JSON.stringify({ ...prev, ...out }));
