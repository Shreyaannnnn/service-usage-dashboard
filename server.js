import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(await readFile(path.join(root, 'data/service-usage.json'), 'utf8'));
const seen = new Set();
const rows = source.flatMap((raw) => {
  const service = String(raw.service ?? '').trim().toLowerCase();
  const row = { ...raw, service };
  const key = JSON.stringify(row);
  if (seen.has(key)) return [];
  seen.add(key);
  if (!row.date || !service || !Number.isFinite(row.requests) || !Number.isFinite(row.errors) || !Number.isFinite(row.cost_usd)) return [];
  row.p95_ms = Number.isFinite(row.p95_ms) ? row.p95_ms : null;
  return [row];
});
const services = [...new Set(rows.map((r) => r.service))].sort();
const dates = rows.map((r) => r.date).sort();

function json(res, body) {
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/usage') {
    let result = rows;
    const service = url.searchParams.get('service');
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    if (service && service !== 'all') result = result.filter((r) => r.service === service.toLowerCase());
    if (from) result = result.filter((r) => r.date >= from);
    if (to) result = result.filter((r) => r.date <= to);
    return json(res, { data: result, services, dateRange: { from: dates[0], to: dates.at(-1) }, quality: { sourceRows: source.length, duplicateRowsRemoved: source.length - new Set(source.map((r) => JSON.stringify({ ...r, service: String(r.service).trim().toLowerCase() }))).size, missingLatency: rows.filter((r) => r.p95_ms === null).length } });
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(await readFile(path.join(root, 'public/index.html')));
  }
  res.writeHead(404); res.end('Not found');
});
server.listen(process.env.PORT || 3000, () => console.log(`Usage dashboard running at http://localhost:${process.env.PORT || 3000}`));
