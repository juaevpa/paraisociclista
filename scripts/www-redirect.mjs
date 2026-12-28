// Tras el build: www.paraisociclista.com redirige (308) al dominio sin www.
// Va aquí porque Vercel ignora los redirects de vercel.json con la salida de Astro.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../.vercel/output/config.json', import.meta.url);
const config = JSON.parse(readFileSync(file, 'utf8'));
config.routes.unshift({
  src: '^/(.*)$',
  has: [{ type: 'host', value: 'www.paraisociclista.com' }],
  headers: { Location: 'https://paraisociclista.com/$1' },
  status: 308,
});
writeFileSync(file, JSON.stringify(config, null, 2));
