/** Compare recent and prior windows, requiring meaningful relative and absolute error-rate increases. */
export function findWorseningServices(rows, windowDays = 7, relativeThreshold = 1.5, absoluteThreshold = 0.0025) {
  if (!Number.isInteger(windowDays) || windowDays < 1) throw new RangeError('windowDays must be a positive integer');
  if (!Number.isFinite(relativeThreshold) || relativeThreshold < 1) throw new RangeError('relativeThreshold must be a number greater than or equal to 1');
  if (!Number.isFinite(absoluteThreshold) || absoluteThreshold < 0) throw new RangeError('absoluteThreshold must be a non-negative number');
  const dates = [...new Set(rows.map(row => row.date))].sort();
  if (dates.length < windowDays * 2) return [];
  const priorWindowDates = dates.slice(-(windowDays * 2), -windowDays);
  const recentWindowDates = dates.slice(-windowDays);
  const priorDates = new Set(priorWindowDates);
  const recentDates = new Set(recentWindowDates);
  const totals = new Map();
  for (const row of rows) {
    const window = priorDates.has(row.date) ? 'prior' : recentDates.has(row.date) ? 'recent' : null;
    if (!window) continue;
    const item = totals.get(row.service) ?? { priorErrors: 0, priorRequests: 0, recentErrors: 0, recentRequests: 0 };
    item[`${window}Errors`] += row.errors;
    item[`${window}Requests`] += row.requests;
    totals.set(row.service, item);
  }
  return [...totals].flatMap(([service, t]) => {
    if (!t.priorRequests || !t.recentRequests) return [];
    const priorRate = t.priorErrors / t.priorRequests;
    const recentRate = t.recentErrors / t.recentRequests;
    const change = recentRate - priorRate;
    return recentRate >= priorRate * relativeThreshold && change >= absoluteThreshold
      ? [{ service, priorRate, recentRate, change, priorWindow: { from: priorWindowDates[0], to: priorWindowDates.at(-1) }, recentWindow: { from: recentWindowDates[0], to: recentWindowDates.at(-1) } }]
      : [];
  }).sort((a, b) => b.change - a.change);
}
