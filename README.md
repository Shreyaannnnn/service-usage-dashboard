# Service Usage Dashboard

A small operations dashboard for reviewing 30 days of usage across services. It uses Node's built-in HTTP server and test runner, so there are no package dependencies to install.

## Run it

Requires Node.js with ES module and `node:test` support.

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
- An alert for the selected service with the highest error rate when it exceeds 1%.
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

`lib/trends.js` exports a helper that compares each service's error rate in the latest seven available dates with the previous seven. Tests cover worsening, unchanged/improving, and insufficient-data cases. The helper is not currently shown on the dashboard.
