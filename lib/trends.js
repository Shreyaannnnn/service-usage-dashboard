/** Compare equal-sized recent and prior windows by daily error rate. */
export function findWorseningServices(rows, windowDays = 7) {
  if (!Number.isInteger(windowDays) || windowDays < 1) throw new RangeError('windowDays must be a positive integer');
  const dates = [...new Set(rows.map(row => row.date))].sort();
  if (dates.length < windowDays * 2) return [];
  const priorDates = new Set(dates.slice(-(windowDays * 2), -windowDays));
  const recentDates = new Set(dates.slice(-windowDays));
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
    return recentRate > priorRate ? [{ service, priorRate, recentRate, change: recentRate - priorRate }] : [];
  }).sort((a, b) => b.change - a.change);
}
