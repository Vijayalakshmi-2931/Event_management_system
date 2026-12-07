# EventSphere Performance Test Report

## Run configuration

- Command: `npm run perf`
- Runtime: Node.js v24.14.0, Express, `better-sqlite3`
- Dataset: copy of the current project SQLite database with 10,000 synthetic attendees, 30 synthetic events, 4 venues, 6 resources, 38 resource assignments, 30 budgets, and 30 expenses. The attendee-write workload added 10 more attendees, making 10,010.
- Concurrency: 10 simultaneous workers for reads (30 requests per endpoint); 5 workers for writes (10 requests per endpoint).
- Measurement: local HTTP elapsed time including response transfer and JSON parsing. RPS is successful requests divided by endpoint wall-clock duration.
- Notifications: Nodemailer JSON test transport; no email was sent.
- Safety: synthetic rows were added to a temporary backup and the temporary database was removed after each run. The project database was not written.

## Latest verification run

Measured on 2026-12-01 after the loopback-listener change. This is one local run; results vary with machine load.

| API operation | Requests | Concurrency | Avg ms | p95 ms | Max ms | RPS | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| Event list | 30 | 10 | 31.36 | 44.42 | 45.86 | 296.33 | 0% |
| Full attendee list, 10,000 rows | 30 | 10 | 1576.42 | 1852.09 | 1866.59 | 6.14 | 0% |
| Attendee page, 100 rows | 30 | 10 | 44.91 | 50.16 | 51.61 | 211.90 | 0% |
| Venue availability | 30 | 10 | 35.99 | 41.71 | 41.87 | 268.58 | 0% |
| Resource utilization | 30 | 10 | 33.72 | 37.66 | 37.88 | 287.34 | 0% |
| Budget list | 30 | 10 | 18.30 | 21.24 | 21.64 | 519.75 | 0% |
| Expense and budget summaries | 30 | 10 | 31.96 | 35.86 | 36.85 | 299.03 | 0% |
| Analytics dashboard | 30 | 10 | 100.29 | 113.43 | 113.59 | 98.89 | 0% |
| Attendance forecast | 30 | 10 | 108.53 | 126.99 | 127.38 | 91.64 | 0% |
| Venue/resource recommendations | 30 | 10 | 110.24 | 111.92 | 112.25 | 89.69 | 0% |
| Attendee registration + test notification | 10 | 5 | 39.02 | 55.45 | 55.45 | 126.49 | 0% |
| Budget update | 10 | 5 | 8.44 | 10.72 | 10.72 | 558.84 | 0% |
| Expense creation | 10 | 5 | 12.25 | 14.34 | 14.34 | 391.91 | 0% |

The unbounded attendee-list baseline before pagination measured 1,620.19 ms average, 1,780.19 ms p95, 1,781.50 ms maximum, and 5.97 RPS (30 requests at 10 concurrent workers). In this latest run, the 100-row page measured 44.91 ms average and 50.16 ms p95. This is a bounded 100-row response compared with a 10,000-row response; it does **not** demonstrate that the backward-compatible unbounded response became faster. The unbounded response remained the largest bottleneck.

## Query and stability observations

- Attendee-list query plan: table scan of `attendees`, primary-key lookup of the matching event. This is expected for returning every attendee ordered by ID; adding an index would not avoid reading the full result.
- Paginated attendee query retains the same scan plan but stops after the requested page. The 100-row page response is substantially smaller.
- Dashboard registration grouping scans attendees and uses a temporary B-tree for grouping by registration date. Dashboard p95 was 113.43 ms in this local run; no index was added because this measurement did not justify the write/storage cost.
- All measured endpoints had a 0% error rate. Health remained connected after load, and `PRAGMA integrity_check` returned `ok`.
- API process was a single local Node process and a single SQLite connection. These figures are local measurements, not a production or multi-host capacity guarantee.

## Remaining performance work

The new `/api/attendees?limit=100&offset=0` option is backward-compatible, but the current frontend does not request pages; it continues to use the unbounded list. Use pagination in the attendee and report UI only with corresponding page navigation and filter semantics so existing reports do not silently omit rows. Browser rendering and export of 10,000 rows were not tested here.
