/** Normalize and validate usage rows, returning cleaned rows and a row-level change log. */
export function cleanUsage(source) {
  if (!Array.isArray(source)) throw new TypeError('Usage data must be an array');
  const rows = [];
  const changes = [];
  const seen = new Set();
  const exactLowercasePairs = new Set();
  for (const raw of source) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const normalized = String(raw.service ?? '').trim().toLowerCase();
    if (raw.service === normalized) exactLowercasePairs.add(`${raw.date}\u0000${normalized}`);
  }

  source.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      changes.push({ row: index, action: 'removed', reason: 'Record is not an object.' });
      return;
    }
    const row = { ...raw };
    const originalService = row.service;
    const service = String(row.service ?? '').trim().toLowerCase();
    const dateServiceKey = `${row.date}\u0000${service}`;
    const wasRenamed = service !== originalService;
    if (wasRenamed && exactLowercasePairs.has(dateServiceKey)) {
      changes.push({ row: index, action: 'removed', field: 'service', from: originalService ?? null, to: service, reason: `Dropped renamed service because ${service} already has a record for ${row.date}; merging it would combine different services.` });
      return;
    }
    if (service !== originalService) {
      row.service = service;
      changes.push({ row: index, action: 'normalized', field: 'service', from: originalService ?? null, to: service, reason: 'Trimmed whitespace and lowercased service names so casing variants group together.' });
    }
    const key = JSON.stringify(row);
    if (seen.has(key)) {
      changes.push({ row: index, action: 'removed', reason: 'Exact duplicate of an earlier record after service-name normalization.' });
      return;
    }
    seen.add(key);
    if (Number.isFinite(row.cost_usd) && row.cost_usd < 0) {
      const originalCost = row.cost_usd;
      row.cost_usd = null;
      changes.push({ row: index, action: 'excluded', field: 'cost_usd', date: row.date, service, from: originalCost, to: null, reason: 'Negative cost is invalid for spend totals; the row remains available for request, error, and latency metrics.' });
    }

    const invalidFields = [];
    if (!row.date) invalidFields.push('date');
    if (!service) invalidFields.push('service');
    for (const field of ['requests', 'errors']) if (!Number.isFinite(row[field])) invalidFields.push(field);
    if (invalidFields.length) {
      changes.push({ row: index, action: 'removed', fields: invalidFields, reason: `Required fields are missing or invalid: ${invalidFields.join(', ')}.` });
      return;
    }
    if (!Number.isFinite(row.p95_ms)) {
      row.p95_ms = null;
      changes.push({ row: index, action: 'set_missing', field: 'p95_ms', from: raw.p95_ms ?? null, to: null, reason: 'Latency is missing or invalid; null keeps the row for other metrics and excludes it from latency averages.' });
    }
    rows.push(row);
  });
  const changesWithContext = changes.map((change) => {
    const raw = source[change.row];
    return {
      ...change,
      date: raw && typeof raw === 'object' ? raw.date ?? null : null,
      service: raw && typeof raw === 'object' ? raw.service ?? null : null,
      normalizedService: raw && typeof raw === 'object' && raw.service != null
        ? String(raw.service).trim().toLowerCase()
        : null,
    };
  });
  return { rows, changes: changesWithContext };
}
