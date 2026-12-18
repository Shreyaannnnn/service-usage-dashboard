# Service Usage Dashboard

A small operations dashboard for reviewing 30 days of usage across services. It uses Node's built-in HTTP server and test runner, so there are no package dependencies to install.

## Run it

Requires Node 18 or later.

```sh
npm start
```

Open <http://localhost:3000>. To use another port, set `PORT` before starting the server:

```sh
PORT=4000 npm start
```

Run the tests with:

```sh
npm test
```

## What's on the page

- Total requests, aggregate error rate, and total cost for the selected data.
- Service filter, date range, and service-name search.
- Daily request-volume chart and per-service request, error-rate, latency, and cost breakdown.
- A **Getting worse** alert when a service’s recent error rate is at least 1.5× its prior rate and at least 0.25 percentage points higher. It compares the latest seven available dates with the previous seven, shows both date windows, and remains visible regardless of the selected service filter.
- A collapsible **Data cleaning notes** section that explains changes made to source rows. The cost card also notes when a day’s cost was excluded.

The API is available at `/api/usage`. It accepts optional `service`, `from`, and `to` query parameters and returns cleaned rows, service/date metadata, and the cleaning change log.

## Data issues and handling

| Data issue | Handling |
| --- | --- |
| `Payments-API` uses different capitalization from `payments-api` | Service names are trimmed and lowercased so ordinary capitalization variants group consistently. |
| The `Payments-API` row on 2026-10-19 has web-gateway's metrics, while `payments-api` already has a row that day | The renamed row is dropped instead of being merged into `payments-api`; the cleaning notes record why. |
| An exact duplicate `payments-api` row on 2026-10-12 | The repeated row is removed and noted. |
| `p95_ms` is missing on two records | The rows remain for request, error, and cost metrics; latency is set to `null` and omitted from latency averages. |
| `search` has a cost of −$130.28 on 2026-10-09 | Only that cost value is set to `null` and excluded from cost totals. Requests and errors remain; the cost card notes that a day was excluded. |

The cleaner also removes malformed rows that lack a date, service, request count, or error count, and records the reason. The source dataset is kept in `data/service-usage.json`; cleaning happens at server startup and does not modify the source file.

## Trend check

The page's **Getting worse** alert compares each service's error rate over the latest seven available dates with the previous seven dates in the selected date range. A service is flagged only when its recent rate is at least 1.5× its prior rate and at least 0.25 percentage points higher. The alert shows both date windows and stays visible when the service filter changes. Tests cover worsening, insignificant increases, unchanged/improving rates, and insufficient data.

## What I checked

I went through the supplied rows and followed up on the cases that could change the totals or make the service breakdown misleading. In particular, I checked that the `Payments-API` row with web-gateway's numbers is dropped even if it appears before the real `payments-api` row, and that the negative search cost does not remove its traffic or errors. I also checked the missing latency values, the exact duplicate, and the trend thresholds so tiny rate changes like ledger's don't trigger the alert. `npm test` covers these cases and passes.
