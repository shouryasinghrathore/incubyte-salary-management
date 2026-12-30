# Salary Management System — Requirements

## Goal and user
Replace spreadsheet-based salary administration for ACME's 10,000 employees across multiple countries with a secure web application. The primary user is an HR manager who maintains compensation records and answers questions about how the organization pays its people.

## In scope
- **Employee management:** Create, view, update and deactivate employee records, including unique employee ID, name, department, country and employment status.
- **Salary management:** Assign and revise annual salaries in an explicit currency; display current salary and retain historical revisions with effective dates.
- **Employee directory:** Search, filter, sort and paginate records by relevant employee and salary attributes.
- **Compensation analytics:** Show employee counts and total, average, minimum and maximum current annual salaries, with breakdowns by department, country and currency.
- **Spreadsheet migration:** Import employee and salary records from CSV with validation and understandable error reporting; export salary records to CSV.
- **Access control:** Authenticate HR users and restrict employee and salary data to authorized users.

## Business rules
- Employee IDs are unique; required fields must be validated. Deactivation preserves employee and salary history; current workforce analytics exclude inactive employees by default.
- Salary amounts must be positive and use a supported currency.
- Salary revisions must preserve history, and current salary must be unambiguous.
- Salary aggregations and comparisons must keep different currencies separate; no mixed-currency totals or averages.
- Invalid CSV records must not silently corrupt or overwrite existing employee or salary data.
- Demonstration data must be synthetic; confidential data must not be exposed to unauthorized users.

## Deliberately out of scope
Payroll disbursement, taxes, payslips and attendance are excluded because the problem concerns compensation administration rather than payroll execution. Live exchange rates and currency conversion are excluded to avoid misleading cross-currency comparisons and external dependencies. Multi-tenancy is excluded because the system serves one organization.

## Quality and delivery
Deliver a functional, deployed Node.js/TypeScript backend and React-based UI with a relational database, a reproducible seed script for 10,000 employees, efficient paginated queries, input validation, and meaningful, fast, deterministic tests of core business rules. Maintain incremental Git commits and concise design, trade-off and AI-use artifacts; provide setup instructions and a video demonstration.

## Success criteria
An authorized HR manager can manage employees, revise and inspect salary history, import and export CSV records, and obtain accurate currency-specific compensation analytics over the seeded dataset.
