import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cleanUsage } from '../lib/clean.js';

const source = JSON.parse(await readFile(new URL('../data/service-usage.json', import.meta.url), 'utf8'));
const cleaned = cleanUsage(source);

test('normalizes the capitalization variant for Payments-API', () => {
  const { rows, changes } = cleanUsage([{ date: '2026-01-01', service: 'Payments-API', requests: 1, errors: 0, p95_ms: 10, cost_usd: 1 }]);
  assert.equal(rows[0].service, 'payments-api');
  assert.ok(changes.some(c => c.action === 'normalized' && c.from === 'Payments-API'));
  assert.equal(cleaned.rows.some(r => r.service === 'payments-api'), true);
});

test('drops an exact duplicate row', () => {
  const removed = cleaned.changes.find(c => c.action === 'removed' && c.reason.includes('Exact duplicate'));
  assert.ok(removed);
  assert.equal(cleaned.rows.filter(r => r.date === '2026-10-12' && r.service === 'payments-api').length, 1);
});

test('drops a renamed service collision on the same date', () => {
  assert.equal(cleaned.rows.filter(r => r.date === '2026-10-19' && r.service === 'payments-api').length, 1);
  assert.ok(cleaned.changes.some(c => c.action === 'removed' && c.row === 151 && c.reason.includes('already has a record')));
});

test('preserves rows with missing latency and records null latency', () => {
  const missing = cleaned.rows.filter(r => r.p95_ms === null);
  assert.equal(missing.length, 2);
  assert.equal(cleaned.changes.filter(c => c.action === 'set_missing' && c.field === 'p95_ms').length, 2);
});

test('excludes negative cost while retaining requests and errors', () => {
  const row = cleaned.rows.find(r => r.date === '2026-10-09' && r.service === 'search');
  assert.ok(row);
  assert.equal(row.cost_usd, null);
  assert.ok(row.requests > 0);
  assert.ok(row.errors > 0);
  assert.ok(cleaned.changes.some(c => c.action === 'excluded' && c.field === 'cost_usd' && c.from === -130.28));
});

test('rejects records without required usage values', () => {
  const { rows, changes } = cleanUsage([{ date: '2026-01-01', service: 'broken', requests: NaN, errors: 1 }]);
  assert.deepEqual(rows, []);
  assert.ok(changes.some(c => c.action === 'removed' && c.fields.includes('requests')));
});
