# T12 application review

## Findings ranked before implementation

| ID | Priority | Finding | Planned disposition |
| --- | --- | --- | --- |
| T12-1 | High | Protected JSON responses can carry employee identities and compensation without an explicit HTTP cache policy. The browser client requests `no-store`, while API callers and intermediaries depend on response headers. | Apply `Cache-Control: no-store` to protected routes and verify it over HTTP. |
| T12-2 | High | The employee edit dialog sends every editable field in its PATCH. A stale dialog can overwrite an unrelated edit made by another HR user. | Send only fields changed from the dialog's opening values and test two concurrent editing views. |
| T12-3 | High | PostgreSQL accepts any three uppercase letters for a salary currency. SQL analytics and CSV export can therefore surface persisted currencies that supported-currency filters cannot select. | Add a validated PostgreSQL check for the existing six approved currencies. Preserve existing revisions and fail the migration if incompatible data exists. |
| T12-4 | Medium | Access tokens are intentionally short-lived and stateless. Sign-out clears browser state, and an issued token remains valid until expiration. Login throttling is process-local and depends on the connection IP. | Record the existing architecture and the separate deployment work. |
| T12-5 | Medium | Offset pagination gives a consistent page and count within one request. Concurrent writes between page requests can still shift results. Broad salary queries perform per-employee lookups and CSV exports buffer their response. | Measure at the required scale and inspect plans before adding indexes or changing query shape. |
| T12-6 | Medium | Report summary and breakdown requests use independent snapshots. Concurrent writes or requests straddling UTC midnight can temporarily produce different populations. Open reports and salary-filtered directory views rely on refetches for time-based changes. | Document the refresh and snapshot limits. |
| T12-7 | Low | CSV export represents current salaries and spreadsheet-escaped cells. Reports with blank salary fields or existing employee identities are intentionally unsuitable as import files. | Document the import and export boundary. |
| T12-8 | Medium | The directory can filter by current salary in a single currency. Its sort options cover profile fields only. The requirement references salary attributes without specifying salary sort order or treatment of unsalaried employees. | Record the gap and keep the existing directory contract for this hardening pass. |

The audit identified three high-priority defects and no critical defects.

## Acceptance review

- Applied the currency migration through Prisma to a disposable PostgreSQL database seeded under the initial schema. A bidirectional `EXCEPT ALL` comparison matched every column of all 20,100 salary revisions across six currencies. PostgreSQL reported the new check as validated.
- Confirmed the regression tests assert the no-store header on authorized and denied HTTP responses, preserve an independent profile change after a refetch while editing, and reject `CAD` and `g1p` at the PostgreSQL constraint. The seeded browser run also exercised distinct HR sessions.
- Checked the benchmark table against the original output and harness. The loopback measurements include the response body, use serial warmups and nearest-rank percentiles, and exclude assertions and cleanup from the timed intervals. Import cleanup restored the baseline row counts between samples. The measurements represent one local host and one synthetic dataset.
- The original analytics interaction timed out while the analytics view rendered under parallel verification. The isolated full suite passed and the affected test passed three additional isolated runs and three simultaneous runs of the same test. Those runs used a narrower workload than the original parallel verification. The timeout did not recur and its cause remains unconfirmed. Test assertions and timeouts stayed unchanged.

## Resolutions and audit evidence

- **T12-1 · HTTP caching.** The authentication guard sets `Cache-Control: no-store` before processing credentials on protected routes. CSV endpoints inherit the same policy. Login retains its existing response policy. The new HTTP test first failed because the protected response lacked the header, then verified it on both HTTP 200 and HTTP 401. The seeded browser and API checks verified the header on actual HR routes. [OWASP HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
- **T12-2 · Concurrent profile edits.** The edit form compares submitted fields with its opening values and PATCHes only changes. An unchanged edit closes without a write. The regression first failed because the PATCH included the original first name. It now verifies that a background refetch and subsequent save preserve another HR user's first-name edit. The browser check uses two independent HR sessions. Concurrent edits to the same field remain last-write-wins.
- **T12-3 · Currency integrity.** A new migration replaces the format check with the six supported currencies already enforced by the API and CSV import. The PostgreSQL regression first showed that `CAD` could be inserted, then verified rejection of both `CAD` and malformed `g1p`. On a disposable database with a historical `CAD` fixture, the migration SQL failed atomically and preserved both the row and the old constraint. After removing just that synthetic fixture, Prisma applied the migration, PostgreSQL reported the new constraint as validated, and an ordered comparison of existing supported salary rows matched before and after. Any real legacy currency outside the supported set requires an explicit data decision before applying the migration. The migration performs no historical data edits.
- **Module boundaries and complexity.** Nest controllers delegate business work to services and data access to repositories. Directory, analytics and CSV share the indexed current-salary SQL fragment. CSV also reuses profile and salary validation. CSV orchestration passes a Prisma transaction through the service to coordinate reference checks and atomic writes. A further abstraction would add little value for the existing module. The fixes reuse the current route guard, PATCH contract and migration mechanism.
- **Persistence and business correctness.** PostgreSQL enforces unique employee codes and emails, foreign keys, positive numeric amounts and one salary record per employee and effective date. Normalization and calendar validation run at the application boundary. Salary writes lock the employee row to serialize with deactivation, and competing same-date writes leave a single revision. CSV validates on preview and again on commit. A duplicate or failed salary write rolls back the entire import. The integration suite exercises those paths and both orderings of a concurrent salary write and deactivation.
- **Monetary precision.** Amounts cross the API as decimal strings and persist in `NUMERIC(15,2)`. PostgreSQL selects the last revision effective on the current UTC date and groups aggregates by salary currency. Tests cover maximum amounts, half-cent rounding, scheduled currency changes, unsalaried employees and inactive exclusions. The frontend uses exact cents for comparisons and exact strings for displayed amounts. Chart geometry uses JavaScript numbers.
- **Access control and secrets.** The HTTP suite covers absent, malformed, expired and wrongly scoped bearer tokens, the role guard, generic login errors, and login throttling. The auth path uses Argon2id and a short token lifetime. Browser tokens stay in memory and the protected cache is cleared at sign-out, expiration and HTTP 401. The audit and seed runs used synthetic records and temporary credentials.

## Verification results

| Check | Result |
| --- | --- |
| `npm --prefix backend test` | 125 passed across 8 Jest suites. |
| `TZ=Pacific/Honolulu npm --prefix backend run test:db` | 57 passed across 6 PostgreSQL suites. Both migrations applied in a fresh PostgreSQL 17 container. |
| Backend lint, typecheck and production build | Passed. |
| `npm --prefix frontend test` | 16 passed across 3 Vitest files in the isolated run. The first run alongside the other suites timed out waiting for the analytics table and passed on the isolated retry without code changes. |
| Frontend lint and production build with typecheck | Passed. |
| `npm audit --omit=dev` in each package | Backend and frontend each reported zero vulnerabilities. |
| `git diff --check` | Passed. |

### Seeded browser workflows

Chrome 159.0.8154.113 passed against the production frontend build, the built NestJS API and PostgreSQL seeded with 10,000 employees. Desktop verified protected deep-link login, invalid credentials, sign-out, search, sorting, pagination, combined directory filters, employee creation, independent HR edits to the same profile, deactivation and reactivation. It verified a maximum-value historical salary, exact current salary, a future revision and preservation of all three revisions on deactivation. The active population changed with employee status, and the filtered report showed only USD.

The browser downloaded the CSV template, surfaced field-level errors, and confirmed that preview and cancel left the database untouched. Explicit confirmation imported one employee. The filtered download preserved exact salary and effective-date text and escaped the formula-like test cell. Keyboard assertions covered initial focus on the status dialog's Cancel button, Escape, chart focus and arrow navigation, mobile drawer open and focus restoration, and a focusable horizontally scrollable directory table. At 375 px the directory and CSV page fit the viewport. The completed run reported no browser page errors. Earlier harness attempts required waiting for the search debounce and resetting the shared local login limiter after repeated smoke logins.

The verification servers and disposable PostgreSQL databases were removed after the run.

## Seed-scale performance

Measured with the built NestJS API on loopback, Node.js 24.24.0 and PostgreSQL 17.12 in Docker Desktop on an Apple Silicon Mac (`Mac16,12`, 10 cores, 16 GiB RAM, Docker VM configured for about 7.7 GiB). The built seed command inserted 10,000 employees and 20,100 salary records. Its repeat run inserted zero rows. Ran `VACUUM ANALYZE` before requests. On December 30, 2026 UTC, the fixture had 9,500 active employees, 9,200 of whom had an effective salary.

Times include the HTTP request, API processing, PostgreSQL and reading the complete response body. Requests ran serially with warm connections and caches. Each scenario had three warmups except the commit, which had two. Percentiles use nearest rank. The 8-sample commit p95 is the maximum observed. Response assertions and database cleanup were outside the timed intervals. All operations started from the same 10,000-person baseline. Each successful commit added 10,000 new employee records and an exact initial revision per employee. Between commits, the harness removed only the benchmark-created employees and salaries and asserted that the original counts were restored.

| Operation | Samples | p50 ms | p95 ms | Max ms |
| --- | ---: | ---: | ---: | ---: |
| Directory first page, 25 rows by employee code | 30 | 5.9 | 7.6 | 8.5 |
| Directory page 400, 25 rows by employee code | 30 | 8.9 | 9.9 | 10.4 |
| Directory search for `Kavya`, sort by last name, 276 matches | 30 | 40.3 | 42.3 | 43.4 |
| Directory for active USD salaries from `80000.01` to `150000.00`, 811 matches | 30 | 17.5 | 20.6 | 22.3 |
| Analytics summary, all active employees | 30 | 14.1 | 15.5 | 15.8 |
| Analytics by department | 30 | 16.3 | 17.2 | 17.4 |
| Analytics by country | 30 | 16.1 | 16.6 | 16.9 |
| Analytics summary for active US Engineering employees with USD salary, 253 matches | 30 | 2.5 | 3.5 | 4.6 |
| CSV full export, 10,000 rows and 1,125,222 response bytes | 30 | 59.4 | 65.0 | 66.7 |
| CSV export for active US Engineering employees with USD salary, 253 rows | 30 | 4.6 | 6.1 | 6.5 |
| CSV import preview, 10,000 valid rows and a 908,986-byte upload | 20 | 234.9 | 249.1 | 250.7 |
| CSV import commit, same 10,000-row upload | 8 | 2,752.8 | 2,784.6 | 2,784.6 |

For the seeded assertions, an independent PostgreSQL query used `DISTINCT ON` to select each employee's effective revision. The harness computed counts and exact currency aggregates in integer cents, compared both analytics breakdowns and the summary with the API, and checked every field in the full and filtered CSV exports. The directory assertions covered ordered pages, the search match count and last-name order, and inclusive USD salary bounds.

`EXPLAIN (ANALYZE, BUFFERS)` on representative SQL showed the employee-code index feeding the first page and the employee/effective-date index serving backward lookups for range count, analytics and export. The two name-search statements each scanned the employee table and took 16.3 ms for page selection and 15.6 ms for count. The active summary used 9,500 indexed salary lookups and took 16.9 ms in PostgreSQL. The full export SQL used 10,000 indexed salary lookups and took 27.5 ms in PostgreSQL. These plan timings are single runs separate from the HTTP measurements. The observed plans and latencies support retaining the existing indexes for this dataset.

## Remaining limitations

- The local serial measurements cover one synthetic population and one request at a time. Production concurrency, latency over a remote connection, cold caches, near-10 MB CSV files and peak memory were outside the measured scenarios. CSV validation and export buffer data, and the most expensive observed operation was the atomic 10,000-row commit.
- Search performs substring scans and offset pages can shift between requests. Salary filters and broad reports perform a current-salary lookup per eligible employee. The directory supports salary range filtering in a selected currency and profile-field sorting.
- Individual JWTs remain usable until their short expiration. Proxy trust, TLS and shared login throttling are deployment work. Localhost throttling uses the connection IP. The production dependency audit covers the locked production npm packages and the registry's reported advisories.
- Separate analytics requests can read different snapshots. The employee profile refreshes current salary at UTC midnight. Report and directory views refresh on query activity such as reopening the view or refocusing the window.
- An export is a current-salary report. It omits salary history and leaves salary fields empty when no revision is effective. Import requires a complete initial salary and a new employee identity. Spreadsheet-safe export prefixes some cells with an apostrophe, which spreadsheet software may remove on resave.
- Browser verification covers Chrome desktop and a 375 px mobile viewport with focused keyboard checks. Full WCAG conformance, screen readers, other browser engines and live deployment remain outside the verification evidence.
