import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { cleanUsage } from './lib/clean.js';
import { findWorseningServices } from './lib/trends.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(await readFile(path.join(root, 'data/service-usage.json'), 'utf8'));
const { rows, changes } = cleanUsage(source);
const services = [...new Set(rows.map((r) => r.service))].sort();
const dates = rows.map((r) => r.date).sort();

function json(res, body) {
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/usage') {
    let dateFiltered = rows;
    const service = url.searchParams.get('service');
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    if (from) dateFiltered = dateFiltered.filter((r) => r.date >= from);
    if (to) dateFiltered = dateFiltered.filter((r) => r.date <= to);
    const worsening = findWorseningServices(dateFiltered);
    const result = service && service !== 'all'
      ? dateFiltered.filter((r) => r.service === service.toLowerCase())
      : dateFiltered;
    return json(res, { data: result, services, worsening, dateRange: { from: dates[0], to: dates.at(-1) }, quality: { sourceRows: source.length, cleanedRows: rows.length, changes } });
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(await readFile(path.join(root, 'public/index.html')));
  }
  res.writeHead(404); res.end('Not found');
});
server.listen(process.env.PORT || 3000, () => console.log(`Usage dashboard running at http://localhost:${process.env.PORT || 3000}`));
