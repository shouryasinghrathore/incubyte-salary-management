# Implementation tasks

Complete in order unless dependencies permit otherwise. Before each task, review its acceptance criteria and resolve open business decisions. Use focused TDD iterations; task completion requires actual verification. Commit each coherent milestone after human review.

| ID | Task | Acceptance criteria |
|---|---|---|
| T00 | Planning | Requirements, architecture and agent guidance committed; no application code yet. |
| T01 | Project scaffold | backend/ NestJS and frontend/ React Vite TypeScript projects; strict typing, lint and test commands; local PostgreSQL setup and .env.example without secrets; health endpoint; AI_WORKFLOW.md started. |
| T02 | Data model and migrations | Prisma models, migration and DB constraints for the five agreed entities; enforce positive salary and unique employee/date; integration tests verify constraints. |
| T03 | HR authentication | Secure password hashing, JWT, authorization guard; protected APIs reject missing/invalid tokens; login tests; document safe synthetic demo access. |
| T04 | Employee directory and master data | Department/country lookup; create/read/update/deactivate employees; validated, paginated, searchable, sortable and filterable list; duplicate and invalid FK tests; preserved records on deactivation. |
| T05 | Salary management | Decide supported currencies and date semantics; assign/revise salary with validated decimal input; immutable history; effective current salary, future revisions and duplicate dates tested; no floating-point money arithmetic. |
| T06 | Compensation analytics | SQL-based current salary aggregation grouped by currency and department/country; correct headcount, sum, average, min and max; exclude inactive by default and handle employees with no effective salary; deterministic tests. |
| T07 | CSV import/export | Agree CSV schema, limits and duplicate handling first; validate inputs, report row errors, preserve history; safe export (including spreadsheet formula injection prevention), authorization and tests. |
| T08 | Reproducible seeding | Seed exactly 10,000 synthetic employees across countries/departments/currencies, salary history and HR demo user; repeatable and safe against accidental production data overwrite. |
| T09 | Frontend foundation | Responsive MUI layout, HR login, protected routes, typed API client and TanStack Query; accessible loading/error states; smoke tests. |
| T10 | Employee and salary UI | Search/filter/sort/paginate directory; employee management and status; salary assignment, revision and history; meaningful form validation and interaction tests. |
| T11 | Analytics and CSV UI | Currency-specific dashboard with Recharts, department/country filters and clear units; import preview/errors and export; test important user interactions. |
| T12 | Verification and hardening | Relevant unit/integration/UI tests; build, lint, typecheck; access controls, validation, monetary correctness and seed-scale performance checks; document actual results and limitations. |
| T13 | Deployment and submission | Deploy functional frontend/API/database; safe synthetic dataset and demo access; verify live workflows; README setup and usage, architecture and AI-workflow evidence; record video demo. |

## Progress
- [x] T00 — Planning
- [x] T01 — Project scaffold
- [x] T02 — Data model and migrations
- [x] T03 — HR authentication
- [x] T04 — Employee directory and master data
- [x] T05 — Salary management
- [x] T06 — Compensation analytics
- [ ] T07 — CSV import/export
- [ ] T08 — Reproducible seeding
- [ ] T09 — Frontend foundation
- [ ] T10 — Employee and salary UI
- [ ] T11 — Analytics and CSV UI
- [ ] T12 — Verification and hardening
- [ ] T13 — Deployment and submission

## Review checkpoint
For each task: prompt and plan → tests → implementation → run checks → human review → update progress and AI workflow → commit. Do not report completion without evidence.
