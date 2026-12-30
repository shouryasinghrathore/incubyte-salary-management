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
