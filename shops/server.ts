import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import config from '../config.json' with { type: 'json' };
import type { Site } from './util.js';
import { templateFashion, templateGadgets } from './sites/template.js';
import { htmlBooks } from './sites/html-books.js';
import { hotel, controlHotel } from './sites/hotel.js';
import { tickets } from './sites/tickets.js';
import { subscription } from './sites/subscription.js';
import { iframeShop, currencyShop, controlHtml } from './sites/misc.js';
import { reactSpa, controlReact } from './sites/react-shops.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const sites: Site[] = [templateFashion, templateGadgets, htmlBooks, reactSpa, hotel, tickets, subscription, iframeShop, currencyShop, controlHtml, controlReact, controlHotel];
const byId = new Map(sites.map((s) => [s.id, s]));

export async function startShops(port = config.port): Promise<http.Server> {
  await build({
    entryPoints: [path.join(here, 'react/App.tsx')], bundle: true, minify: true, format: 'iife', outfile: path.join(here, 'dist/spa.js'),
    define: { 'process.env.NODE_ENV': '"production"' }, jsx: 'automatic', logLevel: 'error',
  });
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const send = (code: number, type: string, body: string) => { res.writeHead(code, { 'content-type': type }); res.end(body); };
    if (url.pathname === '/_assets/spa.js') return send(200, 'text/javascript', fs.readFileSync(path.join(here, 'dist/spa.js'), 'utf8'));
    if (url.pathname === '/') {
      return send(200, 'text/html', `<h1>FeeTrail sandbox shops (synthetic)</h1><ul>${sites.map((s) => `<li><a href="/${s.id}/">${s.id}</a></li>`).join('')}</ul>`);
    }
    const m = url.pathname.match(/^\/([^/]+)(\/.*)?$/);
    const site = m && byId.get(m[1]);
    if (!m || !site) return send(404, 'text/plain', 'not found');
    if (!m[2]) { res.writeHead(302, { location: `/${m[1]}/` }); return res.end(); }
    const html = site.render(m[2], url.searchParams);
    if (html === undefined) return send(404, 'text/plain', 'not found');
    send(200, 'text/html; charset=utf-8', html);
  });
  await new Promise<void>((r) => server.listen(port, r));
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  startShops().then(() => console.log(`FeeTrail sandbox: ${sites.length} shops at http://localhost:${config.port}/`));
}
