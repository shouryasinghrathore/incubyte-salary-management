# Architecture and design decisions

## Scope
See REQUIREMENTS.md. This is a single-organization HR compensation management application for 10,000 employees, not a payroll engine.

## Technology stack
- Backend: Node.js, TypeScript, NestJS, Prisma, PostgreSQL; Jest.
- Frontend: React, TypeScript, Vite, Material UI, TanStack Query, Recharts; Vitest and React Testing Library.
- Authentication: JWT; HR_MANAGER role.

## System architecture
One modular monolith, deployed with a React frontend and PostgreSQL. Modules: auth, employees, departments, countries, salary, analytics, and CSV import/export. Controllers handle HTTP and DTO validation; services own business rules and orchestration; repositories encapsulate persistence and query details; Prisma handles database access. Use explicit repository abstractions only where useful.

```mermaid
flowchart TD
  UI[React frontend] --> API[NestJS REST API]
  subgraph Backend[Modular monolith]
    API --> Modules[Feature modules]
    Modules --> Controllers
    Controllers --> Services
    Services --> Repositories
    Repositories --> Prisma
  end
  Prisma --> DB[(PostgreSQL)]
```

## Logical database schema
| Entity | Fields and constraints |
|---|---|
| User | UUID id PK; name; unique email; passwordHash; role HR_MANAGER; createdAt; updatedAt |
| Department | integer id PK; unique name |
| Country | integer id PK; unique name and ISO alpha-2 code |
| Employee | UUID id PK; unique employeeCode; firstName; lastName; unique email; departmentId FK; countryId FK; status ACTIVE or INACTIVE (default ACTIVE); createdAt; updatedAt |
| SalaryRecord | UUID id PK; employeeId FK; amount NUMERIC(15,2) > 0; ISO currencyCode; effectiveFrom DATE; createdBy FK User; createdAt; unique (employeeId, effectiveFrom) |

```mermaid
erDiagram
  USER ||--o{ SALARY_RECORD : creates
  DEPARTMENT ||--o{ EMPLOYEE : contains
  COUNTRY ||--o{ EMPLOYEE : hosts
  EMPLOYEE ||--o{ SALARY_RECORD : has
```

## Business and persistence decisions
- Country and salary currency are independent; currency is recorded per salary revision. Use a documented supported currency set and validate permitted precision. Do not use JS floating-point arithmetic for exact financial calculations.
- Preserve salary revisions as effective-dated records. Current salary is the record with the greatest effectiveFrom on or before the reporting date. No isCurrent flag or currentSalaryId pointer; future revisions activate naturally.
- Deactivate departing employees instead of deleting them. Preserve salary history. Current workforce analytics exclude inactive employees by default; directory filtering may include them. This status is a current-state flag, not a complete employment-event history.
- Employee and salary uniqueness plus foreign keys and positive-amount constraints protect consistency. Use transactions where a use case writes multiple related records.
- Current salary lookup uses an index on (employeeId, effectiveFrom), supplied by the unique constraint. Add indexes for commonly filtered employee fields based on measured query plans; paginate on the backend.
- Analytics aggregate only effective current records and keep salary currencies separate. Employees with no effective salary are not counted in salary averages.

## Quality and performance
Unit-test services and pure business rules with deterministic dates and mocked repositories; verify persistence, constraints and important HTTP flows through integration tests. Seed 10,000 synthetic employees reproducibly. Perform filtering, pagination and aggregation in SQL instead of loading all records into application memory. Validate CSV inputs and errors, and never silently overwrite existing salary history.

## Trade-offs
A modular monolith avoids distributed-system overhead for this scale. PostgreSQL offers transactions, relational constraints and exact numeric data; Prisma improves typed persistence and migrations. A repository layer enables isolated business tests without requiring full Clean Architecture. Effective dates avoid redundant state and scheduled activation jobs. Separate currency analytics avoids unjustified exchange-rate assumptions. No tax, payroll execution, payslips or multi-tenancy.

## Remaining implementation decisions
Finalize supported currency list, CSV format and duplicate-handling policy, API contracts, security configuration and deployment approach before implementing their corresponding tasks. Historical employment-status reporting is not included in the MVP.
