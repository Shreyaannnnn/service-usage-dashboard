import test from 'node:test';
import assert from 'node:assert/strict';
import { findWorseningServices } from '../lib/trends.js';

const daily = (service, date, requests, errors) => ({ service, date, requests, errors });

test('finds a service with a higher recent error rate', () => {
  const rows = [
    daily('api', '2026-01-01', 100, 1), daily('api', '2026-01-02', 100, 1),
    daily('api', '2026-01-03', 100, 10), daily('api', '2026-01-04', 100, 10),
  ];
  const result = findWorseningServices(rows, 2);
  assert.equal(result.length, 1);
  assert.equal(result[0].service, 'api');
  assert.equal(result[0].priorRate, 0.01);
  assert.equal(result[0].recentRate, 0.1);
});

test('does not flag a tiny increase that is below the absolute threshold', () => {
  const rows = [daily('ledger', '1', 100000, 200), daily('ledger', '2', 100000, 200), daily('ledger', '3', 100000, 210), daily('ledger', '4', 100000, 210)];
  assert.deepEqual(findWorseningServices(rows, 2), []);
});

test('requires both configured thresholds', () => {
  const rows = [daily('api', '1', 100000, 200), daily('api', '2', 100000, 200), daily('api', '3', 100000, 300), daily('api', '4', 100000, 300)];
  assert.deepEqual(findWorseningServices(rows, 2, 1.5, 0.0025), []);
  assert.equal(findWorseningServices(rows, 2, 1.4, 0.0005).length, 1);
});

test('does not flag an unchanged or improving service', () => {
  const rows = [daily('steady', '1', 100, 5), daily('steady', '2', 100, 5), daily('steady', '3', 100, 2), daily('steady', '4', 100, 2)];
  assert.deepEqual(findWorseningServices(rows, 2), []);
});

test('returns no trend until both comparison windows exist', () => {
  assert.deepEqual(findWorseningServices([daily('api', '1', 100, 1)], 1), []);
});
