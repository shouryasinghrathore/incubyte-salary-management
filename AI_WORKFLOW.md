# AI workflow

## T01 — Project scaffold (2026-12-30)

**Prompt**

> Read AGENTS.md and the relevant sections of REQUIREMENTS.md, ARCHITECTURE.md and TASKS.md. Implement only T01 — Project Scaffold. Follow the acceptance criteria, run relevant checks, document actual results and stop for my review. Do not commit or implement T02.

**Scope and decisions**

- Set up separate NestJS and React/Vite projects with strict TypeScript, ESLint, project-specific test runners and npm lockfiles. The frontend uses MUI to render a minimal application shell.
- Use Node.js 24 LTS and npm 11. npm 10 failed during frontend dependency resolution with an internal `edgesOut` error.
- Use Docker Compose for local PostgreSQL with a named volume and a loopback binding. The environment template requires a locally supplied password.
- Define `GET /health` as a liveness endpoint that returns `200` and `{"status":"ok"}` independently of the database.

**Verification**

- Before implementation, Jest received HTTP 404 from the empty Nest module and Vitest found no accessible heading in the empty React component. Both tests passed after implementation.
- With Node.js 24.24.0 and npm 11.21.3, both projects passed `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` (one test per project) and `npm run build`.
- The first backend typecheck picked up conflicting ambient types from the lint and build tooling. Explicit Node and Jest type lists resolved that conflict while keeping strict TypeScript checks enabled.
- The built Nest server returned HTTP 200 and `{"status":"ok"}`. Vite preview returned HTTP 200 for the built index and JavaScript bundle.
- Both development entry points returned HTTP 200. The first frontend probe used the IPv4 loopback address and could not connect. The retry used Vite's advertised `localhost` URL and passed.
- Compose rejected a blank PostgreSQL password. The initial Docker Hub pull failed with an EOF. The retry succeeded, PostgreSQL became healthy, and the host loopback port was reachable. An authenticated query returned the configured `salary_management` database and `salary_app` user. The temporary Compose resources were removed after the check.
- npm reported zero vulnerabilities for the frontend install and for backend production dependencies (`npm audit --omit=dev`). The full backend audit reported 19 moderate findings in the development dependency tree.
- Whitespace checks passed for the new files. Git ignores the local `.env`, installed dependencies and build output.

**Review and closeout (2026-12-30)**

> Review the T01 diff for accidental secrets, unrelated files, unnecessary dependencies and scaffold quality. Briefly summarize the development dependency audit findings. If all acceptance criteria are satisfied, mark T01 complete in TASKS.md, update AI_WORKFLOW.md with the actual review findings, and commit T01 using the message "chore: scaffold backend, frontend and PostgreSQL". Push to main. Do not start T02.

- The assistant reviewed the proposed files and ran a targeted credential scan. It found no credentials or unrelated files. The password field in `.env.example` is blank, Compose rejects an empty password, and Git ignores local environment files. Both lockfiles use public npm registry URLs with integrity metadata.
- Each direct dependency serves the NestJS runtime or CLI, React/Vite/MUI, TypeScript, linting, or smoke testing. Both projects use strict TypeScript. The HTTP smoke test covers the health status, content type and body. The frontend smoke test checks the accessible page heading.
- Both projects passed a fresh `npm ci`, lint, typecheck, one test each, and build. A separate Compose run reached healthy status, exposed the loopback port, and passed an authenticated query. The test database resources were removed.
- npm audit reported 19 moderate affected package entries in the backend development dependency tree. The underlying advisories affect `glob` and `minimatch` through Nest CLI and Jest tooling. npm proposed a major Nest CLI upgrade for part of the findings. The backend production-only and full frontend audits both returned zero findings.
- The assistant verified all T01 acceptance criteria and marked T01 complete. The user authorized the commit and push to `main` once those checks passed.

## T02 — Data model and migrations (2026-12-30)

**Prompt**

> Implement only T02 from TASKS.md, following AGENTS.md and ARCHITECTURE.md. Set up Prisma with PostgreSQL and implement the five approved entities, relationships, enums, constraints and initial migration. Verify database-level enforcement of positive salary amounts, foreign keys, unique identifiers and unique employee/effective-date combinations using isolated integration tests. Use exact decimal storage and DATE for salary effective dates. Document Prisma setup commands and actual verification results in README.md and AI_WORKFLOW.md. Do not implement business APIs, authentication, seeding or T03. Do not mark T02 complete or commit until my review.

**Decisions**

- Configured Prisma 7.10.1 for the existing CommonJS NestJS project and generated the client at backend install. Prisma loads the database URL from the ignored root `.env` or the process environment.
- Added User, Department, Country, Employee, and SalaryRecord with native enums, database-generated primary keys, unique indexes, and restrictive foreign-key deletes. The salary index covers the employee and effective date pair. The initial migration runs in a transaction.
- Used PostgreSQL `NUMERIC(15,2)` and `DATE` for salary amounts and dates. Custom SQL checks reject non-positive amounts and NaN, and enforce uppercase two-letter country and three-letter currency formats. The supported currency list and application-level precision validation are later decisions.
- Used a fresh Compose project and disposable PostgreSQL 17 volume per integration run, with generated credentials and a dynamically allocated loopback port. Test fixtures are synthetic and use fixed dates.

**Verification**

- Wrote integration tests before adding the custom SQL checks. The first runnable test run without the checks accepted zero, negative, and NaN salary amounts and malformed codes. Those five tests failed as expected, and the history test also failed because the invalid writes added rows.
- Adjusted Jest's Prisma execution to support the generated client and assert the PostgreSQL SQLSTATE through the driver adapter. The final run passed all 24 PostgreSQL integration tests and removed its temporary Docker resources. Tests cover the database column types and exact round-trip, each entity's primary key, unique fields, all four foreign keys, the salary date pair, and preservation of salary history.
- Backend clean install, Prisma validation and format check, lint, typecheck, one health smoke test, and build passed with Node.js 24.24.0 and npm 11.21.3. A separate empty-database run applied the migration, a second deploy found no pending migration, and migration status reported that the schema was up to date. Prisma's schema diff reported no differences.
- The initial Prisma dependency install introduced four high audit findings through `effect` and `mysql2`. Targeted Prisma CLI dependency overrides cleared those findings. The final audit reported zero production findings and the same 19 moderate backend development findings as T01.

**Review and closeout (2026-12-30)**

> Review T02 against ARCHITECTURE.md and TASKS.md. Verify database constraints, exact decimal handling, DATE semantics, test database isolation and safe migration behavior. Ensure employee and salary history cannot be accidentally cascade-deleted. If all acceptance criteria pass, update TASKS.md and AI_WORKFLOW.md, then commit and push to main with the message "feat: define Prisma schema and initial database migration". Report any limitations. Do not start T03.

- The assistant checked all five entities, enums, numerical and date types, primary and unique keys, and the four foreign keys against the architecture and acceptance criteria.
- Expanded the tests to cover deleting each of the four referenced parent rows. PostgreSQL rejected each delete and retained the dependent employee and salary rows. The PostgreSQL catalog also confirmed `ON DELETE RESTRICT` for all four foreign keys.
- Both concurrent runs passed all 28 tests with Node running in `Pacific/Honolulu` and `Pacific/Kiritimati`. The date tests verified that timestamps at opposite ends of the same UTC day conflict. Each run replaced deliberately unusable inherited database URLs, used a different loopback port and volume, and cleaned up its Compose resources.
- A fresh migration deployment succeeded, a replay applied nothing, migration status was current, and Prisma found no modeled schema differences. Applying the migration SQL in a separate disposable database with a pre-existing `User` table caused a conflict. PostgreSQL rolled back the schema changes and preserved the existing row.
- Backend clean install, Prisma validation and formatting, lint, typecheck, the health smoke test, and build passed again. T02 met its acceptance criteria and was marked complete.
- Foreign keys protect dependent rows from deletion through their parents. Direct salary updates or deletes remain possible for database roles with those privileges. Code checks enforce format only. PostgreSQL rounds excess fractional digits to the column scale, so input precision validation belongs in the salary write path. [PostgreSQL numeric types](https://www.postgresql.org/docs/17/datatype-numeric.html)

## T03 — HR authentication (2026-12-30)

**Prompt**

> Implement only T03 from TASKS.md, following AGENTS.md and ARCHITECTURE.md. Implement HR login using Argon2id password hashing, short-lived JWT access tokens, DTO validation, login rate limiting, authentication and HR_MANAGER authorization guards. Use secure environment-based JWT configuration, generic invalid-credential responses, normalized email addresses and a controlled HR provisioning command. Do not expose passwords or password hashes. Protect endpoints by default except explicitly public routes. Follow TDD for successful login, invalid credentials, missing, expired and invalid tokens, and unauthorized access. Run relevant checks and record actual results in README.md and AI_WORKFLOW.md. Do not implement public registration, refresh tokens, frontend authentication or T04. Stop for review without committing.

> please check is there is any thingthat is not implemented according to T03

**Implementation and decisions**

- Provisioning writes only the `HR_MANAGER` role, normalizes email in the same way as login, hashes the password with Argon2id, and rejects duplicate emails. The operator supplies the password through stdin and command output omits credentials. Login verifies the stored hash and uses a dummy hash for unknown accounts before returning the same HTTP 401 response. [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- The JWT key comes from the environment as 32 random bytes encoded in hex. Tokens carry a subject, role and access purpose. Verification checks the algorithm, issuer, audience, lifetime and required claims. Token lifetime defaults to 900 seconds and accepts a configured value of 60 to 900 seconds. [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html)
- Mounted distinct global authentication and HR role guards. Only login and health are explicitly public. Login uses strict DTO validation, suppresses malformed-JSON content in error responses, and throttles requests to five attempts per minute per observed IP in each API process.

**Verification and review**

- The first runnable HTTP suite failed all 15 tests before the auth module was attached. Login returned HTTP 404 and the unmarked test route returned 200 without a token. A separate regression test reproduced raw credential text in a JSON parse error, then passed once the login error response was redacted.
- Clean install, lint, typecheck, build, and all 24 backend tests passed. The HTTP tests cover login, generic credential errors, invalid payloads, malformed JSON, missing and invalid tokens, expiration, role rejection, public health, and rate limiting. A test-only controller exercises the global guards through the real Nest application. All 28 PostgreSQL schema integration tests also passed.
- A separate smoke run used the compiled CLI and API against a disposable PostgreSQL instance. It confirmed short-password rejection, normalized email uniqueness, the stored Argon2id parameters, successful login and identical invalid-credential responses. The first run failed because the verifier used the wrong hash-prefix length. The corrected check passed without printing the hash. The test database resources were removed.
- The backend production audit returned zero findings. The full install reported the existing 19 moderate development findings.
- The implementation review found all T03 requirements present and left the task open for the user's acceptance review.

**Review and closeout (2026-12-30)**

> Review T03 against its acceptance criteria. Verify JWT signature and expiry validation, secret handling, password hashing, generic credential errors, default-deny authorization, rate limiting and safe HR provisioning. Ensure passwords, hashes and tokens are not exposed in logs or committed files. Document the single-process rate limiter and lack of immediate token revocation as known limitations. If all checks pass, mark T03 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: implement secure HR authentication". Do not start T04.

- All 24 backend tests and 28 isolated PostgreSQL integration tests passed. Backend clean install, lint, typecheck, and build passed. The production dependency audit returned zero findings. The backend still has 19 moderate development dependency findings.
- The guard tests verified that a valid HR token opens an unmarked route, missing or invalid tokens receive HTTP 401, and a valid signature with the wrong role receives 403. Invalid coverage includes expiration, missing expiry, wrong signature, algorithm, issuer, audience and purpose. The built API failed to start with a missing or malformed signing key.
- The compiled provisioning command read the password from stdin, rejected a password argument and duplicate normalized email, and created two synthetic HR users with distinct Argon2id hashes for the same verification password. PostgreSQL confirmed the expected role and Argon2id parameters.
- The built API returned identical errors for a wrong password and an unknown email, redacted malformed JSON, and blocked the sixth login attempt with HTTP 429 even when it supplied an `X-Forwarded-For` header. Health remained public.
- Replaced fixed test credentials with generated values. The proposed commit scan found no credential material and confirmed that local environment files are ignored and the template's secret fields are empty. Captured default API, provisioning, migration and PostgreSQL logs contained none of the test passwords, encoded hashes, JWT signing keys, or issued access tokens. The disposable database resources were removed. [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- Marked T03 complete after verifying the acceptance criteria. Known limitations are the per-process, per-IP login limiter and the lack of immediate individual token revocation. Tokens remain valid until expiry while their signing key remains active.

## T04 — Employee directory and master data (2026-12-30)

**Prompt**

> Implement only T04 from TASKS.md, following AGENTS.md and ARCHITECTURE.md. Build employee, department and country modules using the Controller-Service-Repository pattern. Reuse a shared Prisma provider. Implement department/country lookup and employee creation, retrieval, update and status management. Support server-side search, filtering, pagination and whitelisted sorting with deterministic ordering. Validate DTOs, unique employee codes and emails, foreign keys and status transitions. Handle errors consistently. Preserve salary history on deactivation and enforce existing HR authorization. Use TDD and verify unit, HTTP and database integration tests. Update README.md and AI_WORKFLOW.md with actual results. Leave salary-specific functionality for T05. Do not implement seeding, frontend or subsequent tasks. Stop for review without committing.

**Decisions**

- The user confirmed that the status endpoint should support both deactivation and reactivation. The API accepts the two existing employment statuses in a separate status-only request. It allows repeating the current status and preserves the employee and all salary rows.
- Employee, department, country, and auth modules use the existing Prisma service through a shared database module. The existing global HR guards cover all new routes. The master-data endpoints read the existing tables in name order.
- Directory text search matches each word against code, names, or email using case-insensitive literal matching. The query combines optional department, country and status filters, applies a whitelisted sort with an ascending UUID tie-breaker, and reads the page and total in a single repeatable-read transaction. [Prisma filtering and sorting](https://www.prisma.io/docs/orm/v7/prisma-client/queries/filtering-and-sorting)
- API writes trim text and normalize email to lowercase. Profile writes exclude status. PostgreSQL enforces uniqueness and foreign keys even for concurrent writes, and the service translates expected database errors to HTTP 400, 404, or 409. The lookup tables are empty on a fresh migration until master data is provided.

**Verification and review**

- Before route registration, all 31 initial directory HTTP tests and the 5 new PostgreSQL tests failed on missing routes. The existing 28 PostgreSQL tests still passed. All 8 service tests also failed before the service methods were implemented.
- Final `npm test` passed 66 tests, including 8 employee service and 34 directory HTTP tests. HTTP coverage includes denied access for missing tokens and the wrong role, valid master-data reads, and rejected malformed DTOs and query parameters.
- Final `npm run test:db` passed 34 tests using the isolated PostgreSQL runner, including 6 directory integration tests. It verified persisted creation and updates, combined filtering, stable pagination, literal wildcard matching, duplicate and foreign-key errors, concurrent creation conflicts, and salary history preservation through deactivation and reactivation. The disposable database resources were removed.
- Backend lint, typecheck, and build passed. The implementation was left unchecked and uncommitted for review.

**Review and closeout (2026-12-30)**

> Review T04 against TASKS.md and ARCHITECTURE.md. Verify shared Prisma provider usage, server-side pagination, bounded page sizes, safe sorting, duplicate handling, foreign key validation, HR authorization and salary history preservation. Review existing test evidence. Rerun affected checks if changes are made. Avoid unnecessary clean installs and duplicate full-suite executions. If all acceptance criteria are satisfied, mark T04 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: implement employee management and master data". Do not start T05.

- A focused Nest application-context check verified that the auth, employee, department, and country repositories receive the same `PrismaService` instance.
- Confirmed that the repository sends search, filters, ordering, offset, and limit to PostgreSQL. The HTTP DTO caps page size at 100 and whitelists the sort field and direction. An ascending UUID breaks ties, and rows and count share a repeatable-read snapshot.
- Reviewed the tests for duplicate codes and normalized emails, concurrent creates, missing department and country references, and HTTP 401/403 on every new route. The salary-history test verifies that deactivation and reactivation leave the stored revision unchanged. The existing migration enforces the same uniqueness and foreign-key constraints.
- Reviewed the existing passing results for all 66 backend tests and 34 isolated PostgreSQL tests, plus lint, typecheck, and build. Acceptance review required documentation changes only. The existing results were reused, and T04 was marked complete.

## T05 — Salary management (2026-12-30)

**Prompt**

> Implement only T05 from TASKS.md, following AGENTS.md and ARCHITECTURE.md. Build the Salary module using the existing Controller-Service-Repository pattern and shared Prisma provider. Support salary assignment, revision, paginated history and current effective salary. Preserve immutable salary records and derive createdBy from the authenticated HR user. Support INR, USD, GBP, EUR, SGD and AUD. Validate positive decimal strings with at most two fractional digits and NUMERIC(15,2) bounds before persistence. Never use floating-point arithmetic for money. Validate calendar dates and determine current salary using UTC dates. Reject duplicate effective dates with HTTP 409 and new salary revisions for inactive employees. Allow future and historical effective dates. Handle missing employees and employees without a current salary explicitly. Follow TDD, including decimal precision, invalid currency, future revisions, duplicate dates, authorization and history preservation. Add salary-related directory filtering where required by REQUIREMENTS.md, without mixing currencies. Run targeted tests during development and relevant verification at completion. Update README.md and AI_WORKFLOW.md with actual results and decisions. Do not implement analytics, CSV, seeding or T06. Stop for review without committing.

**Decisions**

- One append-only POST handles both assignment and revision. Global HR guards protect all salary routes and the controller supplies the verified JWT subject as `createdBy`. Salary amounts use Prisma Decimal and serialize as fixed two-decimal strings. Effective dates are validated as real calendar dates and stored in the existing PostgreSQL DATE column.
- The salary write transaction locks the employee row before checking active status and inserting the new revision. This serializes the check with employee status changes. The existing unique employee/date constraint resolves duplicate writes and the service returns HTTP 409. Salary records are immutable through the application API.
- Current salary selects the greatest effective date on or before today's UTC date. Missing employees and employees with no current salary receive distinct HTTP 404 messages. Existing employees with no records receive an empty history. Both reads are available for inactive employees.
- Directory filtering finds each employee's latest eligible salary in PostgreSQL before applying currency or amount conditions. Inclusive amount bounds require a single supported currency. Filtering, sorting, pagination and counting run in PostgreSQL, with the page and count read from one repeatable-read snapshot.

**Verification and review**

- Wrote the HTTP and integration cases before implementing the module. The first targeted HTTP run had 28 failures on missing salary routes and 7 passing cases. After implementation all 35 targeted tests passed, including authorization, request validation, and invalid salary filters.
- The full backend run passed 101 unit and HTTP tests. The isolated PostgreSQL suite passed 38 tests in each of `Pacific/Kiritimati` and `Pacific/Honolulu`. The four new integration tests verify exact decimal persistence, authenticated authorship, UTC activation, pagination, missing and future-only salaries, concurrent duplicate writes, inactive employees, immutable history, and filtering against current salary in one currency. Each run cleaned up its database resources.
- Type checking caught three imports that needed to be type-only, and lint caught a line break in the new parameterized tests. After those corrections, backend lint, typecheck, build, and `git diff --check` passed.
- T05 remains unchecked and the implementation is uncommitted for human review.

**Review and closeout (2026-12-30)**

> Review T05 against REQUIREMENTS.md, ARCHITECTURE.md and TASKS.md. Verify append-only salary records, exact monetary validation, UTC date handling, authenticated createdBy, concurrent duplicate prevention, and protection against concurrent salary creation and employee deactivation. Verify current salary selection happens before applying salary amount and currency filters. Reuse existing passing test evidence. Run targeted checks for any changes. Avoid unnecessary clean installs and repeated full-suite runs. If all acceptance criteria are met, mark T05 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: implement effective-dated salary management". Do not start T06.

- Reviewed the append-only API, shared Prisma provider, database constraints, amount parsing and exact decimal serialization, UTC date selection, and the verified HR subject used as `createdBy`. Reused the existing 101 backend test results, 38 PostgreSQL test results in both non-UTC time zones, and backend build result. The existing concurrent duplicate test showed one successful insert and one HTTP 409.
- Added two PostgreSQL tests that observe lock waits in both directions. When deactivation holds the employee row first, the waiting salary write sees the committed inactive status, returns HTTP 409, and adds no row. When the salary transaction holds the employee row first, deactivation waits for it and preserves the committed revision.
- Confirmed the directory query selects the newest effective row before testing its currency and amount. The focused regression covers an older record in the requested currency and a separate same-currency history with an older amount in range and a current amount outside the range.
- All six focused salary PostgreSQL tests passed. Backend typecheck, lint, and `git diff --check` passed. The review changes were limited to coverage and documentation. Marked T05 complete.

## T06 — Compensation analytics (2026-12-30)

**Prompt**

> Implement only T06 from TASKS.md, following AGENTS.md and ARCHITECTURE.md. Build the Analytics module using Controller-Service-Repository and shared Prisma. Provide current compensation summary and department-wise and country-wise breakdowns. Include employee counts, salaried and unsalaried counts, total, average, minimum and maximum annual salaries. Support validated department, country and currency filters. Exclude inactive employees by default. Select each employee's latest effective salary as of the current UTC date before filtering or aggregating. Keep currencies separate. Perform aggregation in PostgreSQL using parameterized queries. Preserve exact decimal serialization and define average rounding explicitly. Handle empty datasets correctly. Follow TDD for mixed currencies, missing salaries, future revisions, inactive employees, combined filters, empty results and exact monetary aggregation. Run targeted tests and relevant checks. Update README.md and AI_WORKFLOW.md with actual results. Do not implement CSV, frontend, seeding or T07. Stop for review without committing.

**Decisions**

- Added HR-only summary, department, and country reports. All three accept the same filters. Inactive employees are excluded by default, and `includeInactive=true` includes them. A currency filter scopes both counts and amounts to employees with a current salary in the selected currency.
- The shared latest-salary query uses the employee and effective date index to select the latest eligible row as of today's UTC date. Analytics left-joins that row so the unfiltered currency population includes employees with no effective salary. The currency predicate runs after that selection. The existing salary directory reuses the same query with its existing inner join.
- PostgreSQL computes counts and monetary aggregates in one parameterized statement for each report. Monetary values are returned as two-decimal strings. The average uses the exact sum in cents and the currency-specific salaried count, rounding once to the nearest cent with half cents rounded up. Unsalaried employees are present in headcount only.
- Empty summaries return zero counts and no currency entries. Breakdowns include groups with matching employees, including groups whose employees are all unsalaried. Empty breakdowns return no items.

**Verification and review**

- Before the analytics routes were implemented, all 13 focused HTTP cases and all five initial PostgreSQL cases failed with HTTP 404. After implementation, the 13 HTTP cases passed, and all five initial database cases passed under `Pacific/Kiritimati`.
- Added a database regression for a large average just below a half-cent boundary to verify that the average is rounded only once. The final backend suite passed 114 tests, and the isolated PostgreSQL suite passed 46 tests under `Pacific/Honolulu`, including six analytics cases. The database runner removed its temporary resources.
- Backend lint, typecheck, build, and `git diff --check` passed. T06 remains unchecked and uncommitted for human review.

**Review and closeout (2026-12-30)**

> Review T06 against TASKS.md and ARCHITECTURE.md. Verify current salary selection precedes currency filtering, parameterized SQL, correct aggregation and rounding, inactive employee exclusion, consistent headcounts, empty results and authorization. Document that currency-filtered counts exclude employees with no current salary and that different currencies are never aggregated together. Reuse existing passing test evidence. Run targeted checks only if changes are required. If acceptance criteria are satisfied, mark T06 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: implement currency-aware compensation analytics". Do not start T07.

- Confirmed the lateral query selects at most one salary per employee on or before the current UTC date. The outer query applies the currency filter to the selected record. Prisma binds the date and filter values as parameters, and the report dimensions use fixed SQL fragments.
- Verified that headcount is partitioned into salaried and unsalaried employees, inactive employees are excluded by default, and a currency filter excludes employees with no current salary. PostgreSQL groups monetary values by currency before computing totals, minima, maxima, and the half-up average. The average uses exact cents and rounds once. The README now states these currency rules explicitly.
- Confirmed that empty summaries return zero counts and an empty currency list, empty breakdowns return no groups, and global HR guards cover all three routes. Reused the 114 passing backend tests, 46 passing PostgreSQL tests, and successful lint, typecheck, and build. The review required documentation changes only. The staged diff check passed, and T06 was marked complete.

## T07 — CSV import and export (2026-12-30)

**Prompt**

> Implement only T07 from TASKS.md following AGENTS.md and ARCHITECTURE.md. Build HR-protected CSV import preview, import commit and filtered export endpoints. Use a maintained CSV parser and enforce 10 MB and 10,000-row limits. Define and document the CSV template: employeeCode, firstName, lastName, email, department, countryCode, amount, currencyCode, effectiveFrom. Reuse existing employee and salary validation rules. Resolve department and country references, detect existing and within-file duplicates, return row-numbered validation errors, and prevent overwriting existing employees or salary history. Use a preview without writes and an all-or-nothing transactional import with server-side revalidation. Derive createdBy from the authenticated HR user. Use efficient batched database operations. Export filtered employee and current salary records with exact monetary values and CSV formula-injection protection. Follow TDD for valid and malformed CSV, duplicates, invalid references, rollback, authorization, limits, quoted fields and safe export. Run targeted tests during implementation and relevant final checks. Document actual results in README.md and AI_WORKFLOW.md. Do not implement seeding, frontend or T08. Stop for review without committing.

**Decisions**

- The HR routes accept raw UTF-8 CSV with an exact nine-column template and optional UTF-8 BOM. The upload cap is 10,000,000 bytes and 10,000 data records. Row errors identify the CSV record number, counting the header as 1. Used `csv-parse` 7.0.3 for parsing quoted records and detecting malformed syntax. [CSV Parse documentation](https://csv.js.org/parse/)
- Import reuses the employee identity DTO, salary DTO, and existing amount and date parsing. It resolves department names and country codes using batched reads. Duplicate normalized emails and employee codes are reported with row numbers. Preview does not write. Commit validates the submitted CSV again, checks references and existing employees in the transaction, and inserts new employees and their first salary in batches of 1,000. Database constraints handle concurrent conflicts and failed writes roll back the transaction. The authenticated HR user supplies `createdBy`.
- Export reuses the latest-effective-salary query before applying the currency filter. Department, country, status, and currency can be combined. Employees without current salary have blank salary fields when no currency filter is applied. Amounts are exact two-decimal strings. The export quotes data fields, doubles embedded quotes, and prefixes formula-like values with an apostrophe. Spreadsheet software may strip protective escaping when it saves and reopens a CSV. [OWASP CSV Injection](https://community.owasp.org/attacks/CSV_Injection)

**Verification and review**

- The first targeted run failed all 10 HTTP tests and all seven initial PostgreSQL tests on missing CSV routes. After implementation all 10 HTTP tests and seven initial PostgreSQL tests passed. The initial type check found the parser's generic error metadata needed a type guard before using its record count, which was corrected.
- The final backend suite passed 124 tests. The isolated PostgreSQL suite passed 54 tests under `Pacific/Honolulu`, including eight CSV tests. Coverage includes read-only preview, validation and duplicate errors, authenticated salary authorship, rollback when the creator foreign key fails, concurrent imports, exact and formula-neutralized export, blank salary fields, and an import of exactly 10,000 valid records. The isolated database resources were removed.
- Backend lint, typecheck, build, and `git diff --check` passed. The production dependency audit reported zero findings. The full install reported the existing 19 moderate development findings. T07 remains unchecked and uncommitted for review.

**Review and closeout (2026-12-31)**

> Review T07 against its acceptance criteria. Verify upload limits, preview without writes, transactional rollback, concurrent duplicate handling, exact monetary values, authorization and CSV formula-injection protection. Reuse existing passing test evidence. Run targeted checks only if changes are required. Document known limitations. If all criteria pass, mark T07 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: implement transactional CSV import and export". Do not start T08.

- Confirmed the byte limit applies to declared and chunked uploads, and the data-record limit excludes the header. Existing tests reject 10,001 data records and commit exactly 10,000.
- Confirmed preview reads without writing, while commit revalidates and uses a single transaction across all write batches. The salary foreign-key test verifies rollback of employee inserts, and the overlapping-import test verifies that only the winning request commits. The existing-code and normalized-email tests show that a stale preview cannot overwrite a profile or its salary history.
- Verified salary amounts remain exact decimals through persistence and export. Existing HTTP tests cover both missing credentials and a non-HR role for each CSV route. The export quotes fields, doubles embedded quotes, and neutralizes ASCII and full-width formula prefixes. Documented the memory buffering, the effect of concurrent changes after preview, current-salary-only exports, and the limits of protective CSV escaping after spreadsheet re-save. [OWASP CSV Injection](https://community.owasp.org/attacks/CSV_Injection)
- Reused the passing 124 backend and 54 PostgreSQL tests, including 10 CSV HTTP tests and eight CSV database tests, plus lint, typecheck, and build. The review required documentation changes only. The staged diff check passed, and T07 was marked complete.

## T08 — Reproducible seeding (2026-12-31)

**Prompt**

> Implement only T08 from TASKS.md following AGENTS.md and ARCHITECTURE.md. Create a deterministic, reproducible seed script for exactly 10,000 synthetic employees across six supported currencies, multiple countries and departments. Include realistic country-specific salary ranges, active and inactive employees, historical and future salary revisions, and some employees without a current salary to demonstrate edge cases. Use batched database writes. Ensure safe repeat execution without duplicate records or overwriting existing data. Require explicit opt-in for seeding and never delete existing data. Reuse the secure HR provisioning approach without hardcoded passwords. Verify employee counts, salary validity, referential integrity and repeated execution. Document seed commands and actual results in README.md and AI_WORKFLOW.md. Do not implement frontend or T09. Stop for review without committing.

**Decisions**

- Use `npm --prefix backend run db:deploy` and `npm --prefix backend run build` to prepare the demo database and CLI. Run the existing `hr:provision` command with the README's hidden prompt for `hr-demo@example.test`, then run `npm --prefix backend run db:seed -- --confirm-synthetic`. The seed requires the flag, rejects `NODE_ENV=production`, and attributes salary revisions to the provisioned account.
- Generate stable employee UUIDs, reserved email addresses, and local annual compensation in exact integer cents. Six countries use the six supported currencies and span six departments. A fixed December 31, 2026 UTC reference date exposes historical, future-only, and missing-salary cases. Scheduled salaries start taking effect in 2028.
- Write batches of up to 1,000 employees and their revisions in one transaction. A PostgreSQL transaction lock serializes seed runs. Existing fixtures are identified by UUID, including after code or email edits. Existing reference rows are reused. A conflicting employee code or email rolls back the seed.

**Verification and review**

- Both new PostgreSQL tests failed against the initial command stub. After implementation, all 56 PostgreSQL integration tests passed under `Pacific/Honolulu`. The seed tests verified coverage across countries and departments, all salary bands and currencies, ordered effective dates, salary authorship and employee relationships, rollback on a conflict in the final batch, and preservation of existing data and edits during concurrent and repeated runs.
- Ran the built CLI with the documented provisioning and seed commands on two fresh PostgreSQL 17 databases using `Pacific/Kiritimati` and `Pacific/Honolulu`. The CLI refused an execution without opt-in, a production-mode execution, and execution before HR provisioning. Each first run inserted 10,000 employees and 20,100 salaries, and each rerun inserted zero employees and zero salaries. Ordered exports of business fields had identical SHA-256 digests across the two databases. The comparison included stable employee IDs and HR author email and excluded database-managed timestamps, reference and salary IDs, and password hashes.
- All 124 backend unit and HTTP tests passed. Backend lint, typecheck, build, and `git diff --check` passed. Removed the temporary verification databases. T08 remains unchecked and uncommitted pending human review.

**Review and closeout (2026-12-31)**

> Review T08 acceptance criteria, including deterministic generation, exactly 10,000 employees in a fresh database, salary validity, safe reruns, conflict rollback, explicit opt-in and secure HR provisioning. Reuse existing verification evidence. If all criteria pass, mark T08 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: add reproducible synthetic employee dataset". Do not start T09.

- Confirmed employee identities and fixture values derive from the employee ordinal, salary arithmetic uses integer cents, and effective dates use fixed UTC calendar years. The existing two-database CLI run produced exactly 10,000 employees and 20,100 salary records per database and matching exports of fixture fields across time zones.
- Reviewed the salary validity and referential integrity assertions for all six country bands and currencies, with inactive employees, increasing revisions, future-only records, and employees without salary history. The database enforces positive amounts, foreign keys, and a unique effective date per employee.
- Confirmed each batch writes within one transaction and the advisory lock serializes concurrent runs. The existing final-batch conflict test verified rollback, and the rerun tests preserved edited profiles, existing salary rows, and the HR password hash.
- Confirmed the seed checks explicit opt-in and rejects production mode before connecting. The operator selects the demo database through `DATABASE_URL`. The existing HR command reads the operator's password from standard input and stores an Argon2id hash. The seed reads only the HR account's ID and role.
- Reused the 124 passing backend tests, 56 PostgreSQL integration tests, two fresh-database CLI runs, and passing lint, typecheck, and build. The review required only the task and workflow updates. Marked T08 complete.

## T09 — Frontend foundation (2026-12-31)

**Prompt**

> Implement only T09 from TASKS.md following AGENTS.md and ARCHITECTURE.md. Build a premium, modern SaaS frontend using React, TypeScript, Material UI, React Router and TanStack Query. Use a light theme with indigo, slate, white cards and Inter. Build responsive navigation, HR login, protected routes and logout. Use the existing authentication API, keep access tokens in memory, handle expiry and HTTP 401, and clear protected caches on logout. Provide accessible loading, error and empty states, environment-based API configuration, and employee, analytics and CSV placeholders without fabricated metrics. Run focused frontend tests, lint, typecheck and build. Document actual results in README.md and AI_WORKFLOW.md. Do not implement T10 or T11. Stop for review without committing.

**Decisions**

- Built a light Material UI theme with bundled Inter, desktop navigation, a mobile drawer, and an overview with three workflow links. Each workflow page has a labeled empty state.
- Validated the existing login response before creating an in-memory session. The typed client attaches the bearer token to protected requests. Sign-out, token expiry, and a current-session HTTP 401 abort protected requests and clear the workspace query and mutation caches. The app preserves a requested internal route through login. Login uses a TanStack Query mutation with retries disabled and removes the attempt from its observer when it settles. [TanStack Query cache API](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
- Chose a same-origin `/api` default with Vite proxying to the existing NestJS service in development and local preview. The README documents the build-time API base URL and reverse proxy setup for deployment. [Vite environment variables](https://vite.dev/guide/env-and-mode.html)

**Verification and review**

- The protected deep-link smoke assertion failed against the scaffold before implementation because it rendered only the original heading. The final focused Vitest run passed eight tests covering the pending login announcement, deep-link return, rejection and retry, rate limiting, service failure, malformed login data, mobile navigation, cache clearing, expiry, and protected HTTP 401.
- Frontend lint, typecheck, production build, and `git diff --check` passed. The built preview passed desktop and mobile Chrome smoke tests against NestJS and a fresh PostgreSQL 17 database with a synthetic HR account. Verified incorrect and valid credentials, the full deep-link URL, desktop active navigation, no token in browser storage, sign-in after reload, mobile drawer Escape and focus restoration, and sign-out. Visual inspection identified the mobile header scrolling out of view on entry. The final build makes the header sticky and focuses the main region without scrolling it into view.
- Removed the temporary database and stopped the verification servers. T09 is uncommitted and its checklist entry remains open for human review.

**Review and closeout (2026-12-31)**

> Review T09 against its acceptance criteria. Verify responsive layout, consistent Modern SaaS theme, protected routes, login, logout, token expiry, HTTP 401 handling, query cache cleanup and API configuration. Reuse existing passing test evidence. Run targeted checks only if changes are necessary. If all criteria pass, mark T09 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: build authenticated React application shell". Do not start T10.

- Confirmed the shared Material UI theme uses bundled Inter, indigo accents, a slate background, and white surfaces. The shell switches from a persistent sidebar to a keyboard-operable mobile drawer at the medium breakpoint. Reused the desktop and mobile Chrome smoke results.
- Confirmed the route guard preserves the requested internal URL through login. The typed client validates the login response and sends bearer tokens on protected requests. Tokens stay in memory. Logout, expiry, and HTTP 401 for the active session abort protected requests and clear the query and mutation caches. A login HTTP 401 stays on the form with an accessible error.
- Confirmed that `VITE_API_BASE_URL` configures the build and that the default `/api` prefix is stripped by the Vite proxy before requests reach NestJS. Deployment instructions cover the API proxy and frontend route fallback.
- Reused the eight passing frontend tests, passing lint, typecheck and production build, and Chrome smoke against NestJS and PostgreSQL. The review required documentation changes only. Marked T09 complete.

## T10 — Employee and salary UI (2026-12-31)

**Prompt**

> Implement only T10 from TASKS.md, following AGENTS.md and the existing Modern SaaS theme. Build the real employee directory with server-side pagination, debounced search, sorting and the department, country, status, currency and salary filters. Add employee creation, editing, deactivation and reactivation. Add current salary, paginated history and exact decimal salary revisions with effective dates and current, historical and future states. Reuse shared UI components and TanStack Query. Test interactions, real API integration and responsiveness, run lint, typecheck and build, and document actual results. Stop for review without committing.

**Decisions**

- Directory search waits 300 ms before querying. Filters are applied together and sorting and pagination use the existing directory API. Lookups are shared by the directory and profile forms. The list and salary tables scroll in labeled, keyboard-focusable regions on narrow screens.
- Profile mutations update the saved profile in the cache and invalidate the directory. Salary writes invalidate salary and directory queries since a new record can affect both. Both status transitions require confirmation. The status control preserves read access to compensation history for inactive employees.
- Amounts travel as decimal strings and filter bounds are compared as integer cents. Revision dates travel as calendar-date strings. The backend supplies the current revision and the profile refreshes its current-salary query at UTC midnight.

**Verification and review**

- The first two interaction tests failed against the T09 placeholders. The completed frontend passed 12 tests across two files, including four new interaction tests for server search, sorting and pagination, combined salary filter validation, profile creation and editing, status confirmation, and exact salary revision submission and labels.
- Frontend lint, typecheck, production build, and `git diff --check` passed. During implementation lint flagged a synchronous pagination state update in an effect and typecheck flagged unsupported test matcher options. Both issues were corrected.
- Chrome desktop and 375 px mobile smoke passed through the Vite proxy against NestJS and a clean PostgreSQL 17 instance with the 10,000-employee synthetic dataset. Verified API-backed list pagination, sort, search and filter results, profile creation and editing, both status changes, a leap-day revision of `9999999999999.99`, separate current and future revisions, history pagination with 11 records, and no viewport overflow on mobile.
- Stopped the temporary servers and removed the test database. T10 remains unchecked and uncommitted for human review.

**Review and closeout (2026-12-31)**

> Review T10 against its acceptance criteria. Verify server-side filtering and pagination, employee operations, salary history classification, exact monetary precision, UTC dates, query cache invalidation, responsive layout and error states. Reuse existing passing test evidence. Run targeted checks only if changes are necessary. If all criteria pass, mark T10 complete, update AI_WORKFLOW.md, commit and push to main with the message "feat: build employee and salary management interfaces". Do not start T11.

- Confirmed directory requests send search, sorting, page, page size and applied filters to NestJS. The server applies current-salary filters before returning its page and count. Profile writes update the profile cache and invalidate the directory. Salary writes invalidate the current salary, history and directory queries.
- Confirmed that salary amounts are sent and displayed as decimal strings and that range comparisons use integer cents. Effective dates are validated as UTC calendar dates. History uses the UTC day to identify future revisions and the current-salary endpoint to distinguish current and historical records.
- Reviewed validation, empty states, alerts and retry controls, keyboard-accessible table scrolling, and confirmation for both employee status transitions. Reused 12 passing frontend tests, passing lint, typecheck and build, and desktop and 375 px Chrome smoke against NestJS and PostgreSQL. The review required documentation changes only. Marked T10 complete.

## T11 — Analytics and CSV UI (2026-12-31)

**Prompt**

> Implement only T11 from TASKS.md, following AGENTS.md and the existing Modern SaaS theme. Build API-backed overview and compensation analytics, with department, country and currency filters, exact annual salary metrics and meaningful Recharts comparisons. Add CSV template download, file selection, read-only preview, row validation errors, explicit import confirmation, progress and filtered export. Reuse the API client, authentication, queries and shared components. Invalidate employee and analytics queries after import. Add focused interaction tests, verify desktop and mobile integration and frontend checks, and stop for review without committing.

**Decisions**

- The overview and analytics pages share the summary query. Department and country comparisons chart stacked salaried and unsalaried headcounts. Charts show the ten largest groups when more groups are present. The accompanying tables show every group and retain separate currency rows for annual total, average, minimum and maximum. Monetary display groups the integer digits without converting amounts to floating point. The chart bundle loads when the analytics route opens. [Recharts responsive containers](https://recharts.github.io/api/ResponsiveContainer/)
- The CSV template contains the exact header. Preview posts the raw selected file and presents server errors by row and field. Only a wholly valid preview enables confirmation. Commit posts the same file for transactional revalidation and clears the preview after the request settles. A successful import invalidates directory and analytics queries.
- Export uses the existing authenticated request path with a blob decoder and forwards the optional department, country, status and currency filters to the API. Shared controls handle loading, errors and horizontal table scrolling.

**Verification and review**

- The first three focused tests failed against the T10 placeholders. The final run passed all 15 frontend tests. The new tests cover mixed-currency exact display, all analytics filter requests, preview and commit row errors, the confirmation boundary, cache invalidation, and filtered CSV download.
- Frontend lint, typecheck, production build, and `git diff --check` passed. The built preview passed desktop and 375 px Chrome smoke against NestJS and a temporary PostgreSQL 17 database seeded with 10,000 synthetic employees. Verified six separate currency rows, both charts, combined filters, template download, row errors, and that preview and cancel created no records. Confirming imported exactly one employee with salary `9999999999999.99` and effective date `2024-02-29`. The overview API count increased by one, and the filtered download preserved that amount and date. Mobile verified rendered charts, drawer navigation, invalid-header errors, and no viewport overflow.
- Stopped the verification servers and removed the temporary database. T11 is uncommitted and remains open for review.

**Review and closeout (2026-12-31)**

> Review T11 against its acceptance criteria. Verify API-backed metrics, currency separation, departmental and country salary comparisons, accurate chart labels, CSV preview and confirmation, filtered export, cache invalidation and responsive behavior. Ensure the charts provide monetary comparisons within a single currency. Reuse existing evidence, run targeted checks for changes, mark T11 complete, then commit and push to main. Do not start T12.

- The review found that the charts showed headcounts only. Updated both Recharts comparisons to show backend average annual salary in a single currency. The report filter fixes both chart currencies when selected. Otherwise each chart can select a currency available in its own data. Charts rank with exact cents and use numeric values for bar geometry. Tooltips and tables keep the backend precision, and headings and tooltips identify the currency.
- Reviewed the API-backed metrics, preview and explicit confirmation, export filters, and post-import directory and analytics invalidation. Reused the prior 15-test evidence for existing behavior. All three targeted workflow tests, frontend lint, and the production build with typecheck passed after the chart changes.
- Repeated the desktop and 375 px Chrome smoke against the built preview, NestJS, and a fresh synthetic PostgreSQL database. It verified the updated monetary charts and USD filtering along with CSV preview, commit, export, and responsive behavior. Marked T11 complete.

## T12 — Verification and hardening (2026-12-31 IST)

**Prompt**

> Implement only T12. Audit the complete application against REQUIREMENTS.md, ARCHITECTURE.md and AGENTS.md. Prioritize findings before changing code and fix critical and high-priority defects with regression tests. Verify and measure representative HR workflows at 10,000 synthetic employees. Run the complete suites, lint, typechecks, builds and production dependency audits. Record actual findings, results and limitations in REVIEW.md and AI_WORKFLOW.md. Leave deployment, the T12 checkbox and the commit for human review.

**Decisions and review findings**

- Recorded priorities in `REVIEW.md` before implementation. The source audit identified three high-priority defects. Protected API responses lacked an explicit no-store policy, a stale profile editor could overwrite another HR user's unrelated changes, and the database accepted unsupported salary currencies. The new regression tests reproduced all three before the fixes.
- Set `Cache-Control: no-store` centrally for protected routes. Changed the employee editor to submit a PATCH containing only changes since the dialog opened. Added a validated migration for the existing six-currency allowlist. A legacy unsupported record caused the migration SQL to fail atomically in a disposable database. Applying it after removing the deliberately inserted fixture preserved every field of the existing supported salary record.
- Retained existing query shapes and indexes based on the measured plans and local HTTP timings. Documented the limits around concurrent edits to the same field, offset pagination, report snapshots, directory salary sorting, CSV buffering and stateless tokens.

**Verification**

- Passed 125 backend unit and HTTP tests, 57 PostgreSQL integration tests, and 16 frontend tests. Backend and frontend lint, typecheck and production builds passed. Both production npm audits reported zero vulnerabilities. The first frontend run timed out in the analytics interaction during parallel verification. The complete isolated run passed without a code change.
- Provisioned two synthetic HR users and seeded a fresh PostgreSQL 17.12 database with 10,000 employees and 20,100 salary records. The seed repeat added zero rows. Built Chrome desktop and 375 px mobile workflows passed after the smoke harness accounted for search debounce and the shared login rate limit. Verified access controls, employee management, concurrent profile edits, exact effective-dated salary history, analytics filters, and CSV validation, confirmation and export. Keyboard checks covered dialogs, mobile navigation, chart focus and a scrollable directory table.
- Measured warm serial HTTP requests against the seeded database. Representative p95 times were 7.6 ms for the first directory page, 42.3 ms for name search, 15.5 ms for analytics summary, 65.0 ms for full CSV export, 249.1 ms for a 10,000-row preview, and 2.78 s for a 10,000-row commit. The review records sample sizes, SQL plans, verification against independent dataset calculations and the limits of the measurements.
- T12 remains unchecked and the changes are uncommitted. Human review is pending.

**Review and closeout (2026-12-31 IST)**

> Review T12 against its acceptance criteria. Verify migration preservation, the three regression tests and benchmark documentation. Investigate the initial frontend test timeout. Reuse passing evidence and run targeted checks as needed. If the criteria pass, mark T12 complete and commit and push to main with the requested message. Leave deployment for T13.

- Applied the initial schema in a disposable PostgreSQL 17.12 database, seeded 10,000 employees and 20,100 revisions, then applied the currency migration through Prisma. Compared every salary column with the pre-migration snapshot using `EXCEPT ALL` in both directions. All 20,100 revisions across six currencies matched, and the new constraint was validated.
- Reviewed the assertions and reused the passing HTTP, PostgreSQL, frontend and seeded browser evidence for all three fixes. Cross-checked the reported performance values, timings, warmups and percentiles against the original harness and logs. The review documents the boundaries of the measurements and the remaining application limitations.
- Inspected the initial analytics timeout and ran the affected test three times in isolation and three times simultaneously. All six runs passed. The original timeout remains recorded, and its cause is unconfirmed. The test was unchanged. The full suites, lint, typechecks, builds and production audits retained their original passing evidence.
- Marked T12 complete after the acceptance review. T13 remains open.

## T13 — Deployment preparation (2026-12-31 IST)

**Prompt**

> Prepare deployment only for a Render Static Site, Render Free Web Service, and Neon PostgreSQL 17. Configure builds, platform binding, CORS and database connections. Document safe migrations and one-time HR provisioning and synthetic seeding. Preserve local development, run targeted verification, and leave the changes uncommitted and T13 unchecked for review.

**Decisions**

- Added a Render Blueprint for the two services with Node 24.24.0, manual deploys, a liveness check, and a static SPA rewrite. Each build includes development dependencies for compilation. The API enables CORS for exactly the configured HTTPS frontend origin with the methods and headers used by the app. Render production uses `0.0.0.0` and the platform port. Local development keeps loopback binding and Vite's `/api` proxy. [Render Blueprint reference](https://render.com/docs/blueprint-spec)
- Kept `DATABASE_URL` for the API's pooled connection using a restricted role. Prisma CLI uses the direct `MIGRATION_DATABASE_URL` when supplied. The README gives an operator-only migration, provisioning, and seed sequence against `salary_demo`, with secrets entered through hidden prompts. The seed still requires explicit confirmation and refuses production mode. Render's build and start commands contain no database writes. [Neon pooling and direct connections](https://neon.com/docs/connect/connection-pooling)

**Verification**

- The new HTTP configuration test initially failed because the deployment configuration was missing. After implementation, 38 targeted backend tests passed across HTTP configuration, health, authentication, and CSV. Eight frontend auth and navigation tests passed. Both packages passed lint and typecheck, and both Render build commands passed from clean temporary service roots. The frontend bundle contained the test HTTPS API URL, and `render.yaml` passed validation against Render's published Blueprint JSON Schema.
- Rehearsed the setup on a disposable PostgreSQL 17 database. Prisma applied both migrations and reported the schema current with a working migration URL and unusable runtime URL. The CLI provisioned one synthetic HR user, refused production-mode seeding and seeding without opt-in, then inserted 10,000 employees and 20,100 revisions. The built API listened on the configured wildcard port and passed preflight, origin rejection, login, directory, profile edits, salary, analytics, and CSV import and export using the restricted PostgreSQL role. The test resources were removed.
- The README records dashboard steps and free-tier constraints. Hosted TLS, live Render routing, and end-to-end cloud checks are pending approval and deployment. T13 remains unchecked and the working changes are uncommitted.

**Approved demo deployment**

> Proceed with the existing Neon project and two free Render services once database connectivity is verified. Use the feasible PostgreSQL version. Retry deployment after the repository is made public.

- Verified that the existing Neon project uses PostgreSQL 18 in Singapore. Used it with a dedicated `salary_demo` database. Applied both Prisma migrations through the direct connection, provisioned the synthetic HR account, confirmed 10,000 employees and 20,100 revisions, and verified the restricted pooled login. The runtime role could create employees and salary revisions and lacked privileges to edit or delete salary history or create schema objects.
- Render initially rejected the repository as unfetchable. After GitHub served `main` without credentials, deployed commit `7a5e972` to the [Render Static Site](https://incubyte-salary-web.onrender.com) and [Render Free Web Service](https://incubyte-salary-api-tzb0.onrender.com/health) in Singapore. Both deployments reached `live` with automatic deploys disabled.
- Verified the live deep-link fallback and API URL embedded in the frontend bundle. Live HTTP checks passed for health, denied unauthenticated access, allowed and denied browser origins, HR login, the 10,000-employee directory, exact current salary serialization, six-currency analytics, read-only CSV preview and full CSV export. A hosted interactive browser run and the demo video remain pending. T13 stays unchecked.

## Local development startup (2026-12-31 IST)

- Provided the backend and frontend development commands. The user then reported that NestJS could not start because `JWT_SECRET` failed validation.
- Confirmed the root `.env` was missing the key and added a 32-byte random value encoded as 64 hex characters. Port 3000 was occupied, so the smoke check used port 3010 and pointed Vite's proxy at it.
- Started both development scripts with Node 24. The API health endpoint and the same endpoint through Vite both returned HTTP 200 with `status: ok`. The smoke check covered startup and proxy routing. Database connectivity and sign-in were outside its scope.
