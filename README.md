# Salary Management

## Prerequisites

Install Node.js 24 LTS, npm 11 and Docker with Compose. The repository includes an `.nvmrc` for use with nvm.

## Local PostgreSQL

From the repository root, copy the environment template and set a local password in the ignored `.env` file. To generate a password, run `openssl rand -hex 24`.

```sh
cp .env.example .env
# Set POSTGRES_PASSWORD and DATABASE_URL in .env.
docker compose up -d --wait
```

PostgreSQL is available at `127.0.0.1:5432` by default. Set `POSTGRES_PORT` in `.env` if that port is occupied. Run `docker compose down` to stop the database and retain its data. PostgreSQL applies the initialization credentials when it first creates the data volume.

## Prisma setup

Set `DATABASE_URL` in the root `.env`. With the default Compose settings, use `postgresql://salary_app:<password>@127.0.0.1:5432/salary_management?schema=public`. Replace the password placeholder with the URL-encoded value of `POSTGRES_PASSWORD`. Match the port, user, and database name to your Compose settings.

```sh
npm --prefix backend ci
npm --prefix backend run db:deploy
npm --prefix backend run db:status
```

The backend install generates Prisma Client. After changing the schema, regenerate it with `npm --prefix backend run db:generate`.

The initial migration creates the five models, their keys and enums, and PostgreSQL checks for positive salaries and uppercase code formats. Salary amounts use `NUMERIC(15,2)` and effective dates use `DATE`. The country and currency checks enforce the two- and three-letter formats. The application’s supported currency list is a later decision.

## Run the applications

Run each block in a separate terminal from the repository root. Set the backend environment variables described under HR authentication before starting the API.

```sh
npm --prefix backend ci
npm --prefix backend run dev
```

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open the Vite URL printed in the terminal. The API listens at `http://127.0.0.1:3000`. You can override its port with the `PORT` environment variable.

```sh
curl -fsS http://127.0.0.1:3000/health
```

The endpoint returns `{"status":"ok"}` when the API is running. The liveness check makes no database query.

## Frontend workspace

Open the Vite URL and sign in with an HR account provisioned as described below. The overview shows active workforce and compensation totals and links to the employee directory, analytics, and CSV workflows. After sign-in, protected deep links return to the requested page.

The browser holds the access token in memory. Reloading the page requires signing in again. Signing out, reaching the token deadline, or receiving HTTP 401 on a protected request ends the browser session and clears its TanStack Query cache.

The API base defaults to `/api`. Vite forwards that prefix to `http://127.0.0.1:3000` and strips it before sending the request to NestJS. If the local API uses another port, copy `frontend/.env.example` to `frontend/.env.local` and set `API_PROXY_TARGET` to the API origin.

For the hosted demo, set the public `VITE_API_BASE_URL` to the Render Web Service's HTTPS origin when building the frontend. See [Render and Neon demo deployment](#render-and-neon-demo-deployment). [Vite environment variables](https://vite.dev/guide/env-and-mode.html)

```sh
npm --prefix frontend test -- src/App.test.tsx
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

T09 verification passed all eight focused frontend tests, lint, typecheck, and the production build. A Chrome smoke test at desktop and mobile sizes used the production preview with the existing NestJS API and a temporary PostgreSQL 17 database. It verified invalid and valid HR sign-in, deep-link return, session loss on reload, mobile drawer navigation, and sign-out.

### Employee directory and profiles

Open **Employees** to search, sort, and page through the directory. **Apply filters** combines department, country, status, and current salary filters. Choose a currency before entering either inclusive salary bound. The backend applies these filters before pagination.

Use **Add employee** to create a profile. Departments and countries come from the API and must exist before creating employees. Open a profile to edit it or confirm deactivation or reactivation. Active employees can receive salary revisions. Enter the annual amount as a decimal with up to two fractional digits. The effective date is a UTC calendar date. The profile shows the current annual salary and paginated history, including historical and future revisions.

T10 verification passed all 12 frontend tests, including four employee workflow tests, plus lint, typecheck, and the production build. Desktop and mobile Chrome smoke tests used the Vite proxy, NestJS, and a temporary PostgreSQL 17 database with the synthetic seed. They exercised directory pagination, sorting, search and filters, employee creation and editing, both status transitions, and exact salary revisions and history pagination.

### Analytics and CSV workflows

Use **Analytics** to filter active employees by department, country, and currency. The department and country charts compare average annual salaries in one currency at a time. Choose a chart currency when the report includes several currencies, or apply the report currency filter to both charts. Hover over a bar or navigate it with the keyboard to see the exact average. Expand the data tables to see headcounts and annual salary figures by currency. With a currency filter applied, the headcounts include only employees with a current salary in that currency.

In **CSV workflows**, download the header template, fill it using the CSV format documented below, and select **Preview file**. Preview checks the file without saving it. Fix the reported row errors before using **Review import** and **Confirm import**. The API revalidates the entire file before saving it. After a successful import, the frontend refreshes the employee directory and analytics caches.

Choose optional department, country, status, and currency filters under **Export compensation**, then select **Download export**. The download contains the matching employee rows and their current salaries.

T11 verification passed all 15 frontend tests, lint, typecheck, and the production build. Desktop and 375 px mobile Chrome smoke tests passed against the built preview, NestJS, and a temporary PostgreSQL 17 database loaded with synthetic data.

## HR authentication

Before starting the API, set `DATABASE_URL` and `JWT_SECRET` in the ignored root `.env`. Generate a separate key for each environment with `openssl rand -hex 32`. Access tokens expire after 900 seconds by default. Set `JWT_ACCESS_TTL_SECONDS` between 60 and 900 seconds to use a shorter lifetime.

After applying the migrations, a trusted operator with database access can provision a synthetic HR account from the repository root. Enter a unique demo password of 15 to 128 characters at the hidden prompt. The command reads it from standard input and rejects duplicate normalized emails.

```sh
npm --prefix backend run build
bash -c '
  IFS= read -rs -p "Demo HR password: " hr_demo_password || exit 1
  printf "\n" >&2
  printf "%s\n" "$hr_demo_password" | npm --silent --prefix backend run hr:provision -- --name "Demo HR" --email hr-demo@example.test
'
```

Send `POST /auth/login` with JSON fields `email` and `password`. A successful response includes `accessToken`, `tokenType` and `expiresIn` in seconds. Send `Authorization: Bearer <accessToken>` on protected requests. Unmarked routes require a valid `HR_MANAGER` token. The liveness and login endpoints are public. Invalid credentials return the same HTTP 401 response for an unknown email and a wrong password.

The login limit is five attempts per minute per client IP in one API process. Deploy behind HTTPS outside localhost. Shared rate limiting and proxy trust settings are deployment concerns. Individual access tokens remain usable until expiration and have no immediate revocation mechanism. [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

T03 verification on 2026-12-30 passed 24 backend tests and 28 PostgreSQL schema integration tests. A separate run used a fresh PostgreSQL instance to provision a synthetic HR manager and log in through the built API. It verified the stored Argon2id parameters, duplicate-email rejection, and identical responses for a wrong password and an unknown email. Backend clean install, lint, typecheck, and build also passed.

## Employee directory and master data

Use an `HR_MANAGER` bearer token for each of these endpoints.

| Method and path | Behavior |
| --- | --- |
| `GET /departments` | Lists department IDs and names in name order. |
| `GET /countries` | Lists country IDs, names, and ISO codes in name order. |
| `GET /employees` | Returns `{ items, total, page, pageSize }` for the filtered directory. |
| `POST /employees` | Creates an active employee from `employeeCode`, `firstName`, `lastName`, `email`, `departmentId`, and `countryId`. The two IDs must reference existing master data. |
| `GET /employees/:id` | Returns one employee and their department and country. |
| `PATCH /employees/:id` | Updates one or more profile fields from the create request. Emails are trimmed and lowercased. |
| `PATCH /employees/:id/status` | Accepts `{ "status": "INACTIVE" }` to deactivate or `{ "status": "ACTIVE" }` to reactivate. Repeating a status is allowed. Salary history is preserved. |

For example, `GET /employees?search=mira%20kelly&status=ACTIVE&departmentId=2&page=1&pageSize=25&sortBy=lastName&sortOrder=asc` returns matching active employees in department 2. Search matches each word case-insensitively against employee code, first name, last name, or email. Filters for `departmentId`, `countryId`, and `status` can be combined. Both statuses are included by default.

Page numbers start at 1. The default page size is 25 and the maximum is 100. Sort fields are `employeeCode`, `firstName`, `lastName`, `email`, `status`, and `createdAt`. The default is `employeeCode` ascending. An ascending UUID breaks ties for every sort. Counts and rows use the same PostgreSQL snapshot within each response.

Invalid inputs and missing department or country references return HTTP 400. A valid employee UUID with no matching record returns 404, and duplicate employee codes or emails return 409. The lookup endpoints read existing master data, so a fresh database returns empty lists.

T04 verification on 2026-12-30 passed 8 employee service tests, 34 directory HTTP tests, and 6 directory tests against isolated PostgreSQL. The database tests covered combination filters, stable pagination, concurrent duplicates, invalid references, and unchanged salary records after both status transitions. The full backend runs passed 66 unit and HTTP tests and 34 PostgreSQL integration tests. Backend lint, typecheck, and build also passed.

## Salary management

Use an `HR_MANAGER` bearer token and the employee UUID for these routes.

| Method and path | Behavior |
| --- | --- |
| `POST /employees/:id/salary` | Appends a salary assignment or revision and returns HTTP 201. The API records the authenticated HR user's ID in `createdBy`. |
| `GET /employees/:id/salary` | Returns `{ items, total, page, pageSize }` in effective-date order, newest first. History includes future records. Pagination starts at page 1 and defaults to 25 records, with a maximum of 100. An employee with no records has an empty history. |
| `GET /employees/:id/salary/current` | Returns the record with the latest effective date on or before today's UTC date. A future revision takes effect at midnight UTC on its effective date. |

Send an annual amount, currency, and effective date.

```json
{ "amount": "95000.50", "currencyCode": "USD", "effectiveFrom": "2026-01-01" }
```

Supported currencies are INR, USD, GBP, EUR, SGD, and AUD. Amounts are positive decimal strings with up to two fractional digits and a maximum of `9999999999999.99`. Responses return amounts as strings with exactly two fractional digits. Effective dates are calendar dates in `YYYY-MM-DD` format. Active employees can receive historical and future revisions. Each successful write adds a new record and preserves earlier records.

Invalid input returns HTTP 400. A missing employee returns 404. The current-salary endpoint also returns 404 with a distinct message when the employee has no effective salary. A duplicate effective date for the employee or an attempt to add a record for an inactive employee returns 409. HR can read salary history and current salary for inactive employees.

For directory filtering, use `GET /employees?salaryCurrency=USD&minSalary=90000.00&maxSalary=110000.00`. Currency alone is supported. Either amount bound is optional and inclusive, and both require `salaryCurrency`. Filters apply to each employee's current salary, excluding employees who have no effective salary. Salary filters combine with the existing directory filters and sorting.

T05 verification passed 101 backend unit and HTTP tests, 38 isolated PostgreSQL integration tests, and backend lint, typecheck, and build. The PostgreSQL suite passed in both `Pacific/Kiritimati` and `Pacific/Honolulu`, including a salary revision becoming current at UTC midnight.

## Compensation analytics

Use an `HR_MANAGER` bearer token for all three reports.

| Method and path | Response |
| --- | --- |
| `GET /analytics/summary` | Returns `asOf`, `employeeCount`, `salariedCount`, `unsalariedCount`, and `byCurrency`. |
| `GET /analytics/by-department` | Returns `{ asOf, items }`. Each item includes the department's `id` and `name`, the three counts, and `byCurrency`. |
| `GET /analytics/by-country` | Returns the same breakdown for countries. |

`asOf` is today's UTC date. The report selects one salary per employee using the latest effective date on or before `asOf`. Employees with no such record count as unsalaried. Every monetary aggregate is calculated within a single currency. The `byCurrency` array is ordered by currency code. Each entry has `currencyCode`, `salariedCount`, and annual `total`, `average`, `min`, and `max`, returned as decimal strings with two fractional digits. The average divides the exact currency total by that currency's salaried count and rounds once to the nearest cent, with half cents rounded up.

The reports accept optional `departmentId` and `countryId` filters using positive integer IDs. Inactive employees are excluded by default. Pass `includeInactive=true` to include them. The optional `currencyCode` accepts INR, USD, GBP, EUR, SGD, or AUD and limits all counts and amounts to employees whose current salary has that currency. Currency-filtered counts exclude employees with no current salary, so `unsalariedCount` is zero. For example, `GET /analytics/by-country?departmentId=2&currencyCode=USD` returns the matching USD populations by country.

Empty summaries have zero counts and an empty `byCurrency` array. Breakdowns list departments or countries with matching employees, ordered by name and then ID. A group with only unsalaried employees has an empty `byCurrency` array, and a breakdown with no matching groups returns empty `items`.

T06 verification passed 114 backend unit and HTTP tests and 46 isolated PostgreSQL integration tests, including six analytics database tests. Analytics coverage includes the UTC midnight rollover, currency changes, exact totals, and averages at and just below a half-cent boundary. Backend lint, typecheck, and build also passed.

## CSV import and export

Use an `HR_MANAGER` bearer token for all CSV routes. Upload the file as the raw request body with `Content-Type: text/csv; charset=utf-8`. The upload limit is 10 MB (10,000,000 bytes) and 10,000 data records, excluding the header. UTF-8 files may include a byte order mark.

### Import template

Use this exact header and column order.

```csv
employeeCode,firstName,lastName,email,department,countryCode,amount,currencyCode,effectiveFrom
EMP-100,Ada,Lovelace,ada@example.test,Engineering,US,95000.50,USD,2026-01-01
```

Each row creates one active employee and one initial salary record. All nine fields are required. Quoted fields can contain commas and escaped double quotes. Employee names and codes are trimmed, and email is trimmed and lowercased. The trimmed department name must match existing master data exactly. `countryCode` must match an existing uppercase two-letter country code. Amount, currency, and effective date follow the salary API rules.

| Method and path | Behavior |
| --- | --- |
| `POST /csv/import/preview` | Returns HTTP 200 with `{ rowCount, validRowCount, errors }`. It validates the file and reads existing data without writing. |
| `POST /csv/import/commit` | Accepts the CSV again, revalidates it inside the commit workflow, and returns HTTP 201 with `{ importedCount }` on success. It writes all employees and their salary records in one transaction and records the authenticated HR user's ID in `createdBy`. |

Row errors have `row`, `field`, and `message`. Row numbers count CSV records, with the header at row 1. Repeated employee codes or normalized emails within the file invalidate every affected row. Existing employee codes and emails also produce errors. Imports only create records, so existing employee profiles and salary history are preserved.

An invalid file structure or a commit with validation errors returns HTTP 400. Oversized uploads or files with too many data records return HTTP 413. Unsupported media types or compressed uploads return HTTP 415. A database conflict that cannot be attributed to a row returns HTTP 409 with instructions to preview and retry.

### Filtered export

`GET /csv/export` downloads `compensation.csv` in the template column order. Optional filters are `departmentId`, `countryId`, `status` (`ACTIVE` or `INACTIVE`), and `currencyCode`. Both statuses are included by default. For example, `GET /csv/export?departmentId=2&status=ACTIVE&currencyCode=USD` returns active employees in department 2 whose current salary is in USD.

The export selects one salary per employee as of today's UTC date before applying the currency filter. Employees with no current salary have blank salary fields in exports without a currency filter. Amounts have exactly two fractional digits. The file is ordered by employee code and contains only the header when there are no matches. Data fields are quoted, embedded quotes are doubled, and cells with formula-like prefixes are prefixed with an apostrophe for spreadsheet safety.

### Known limitations

Preview reflects the data available at validation time. A concurrent import or master-data change can cause commit to reject a previously valid file. Uploads are buffered within the byte limit, and export buffers all matching rows in memory. Export contains the current salary only.

The protective apostrophe is part of the exported value and changes affected text cells. Spreadsheet software can remove protective escaping when saving and reopening a CSV. [OWASP CSV Injection](https://community.owasp.org/attacks/CSV_Injection)

T07 verification passed 124 backend unit and HTTP tests and 54 isolated PostgreSQL integration tests, including eight CSV database tests. The CSV tests imported the full 10,000-record limit and verified preview, rollback, concurrent duplicate handling, quoted fields, and filtered export. Backend lint, typecheck, and build passed.

## Seed a demo database

Point `DATABASE_URL` at a local or disposable demo database. From the repository root, apply migrations and build the backend.

```sh
npm --prefix backend run db:deploy
npm --prefix backend run build
```

Provision `hr-demo@example.test` once using the hidden password prompt in [HR authentication](#hr-authentication). The seed uses that HR manager to attribute salary revisions. Then run the seed with explicit opt-in.

```sh
npm --prefix backend run db:seed -- --confirm-synthetic
```

The command refuses `NODE_ENV=production`. It inserts employees and their salary records in batches within one transaction, reuses countries by code and departments by name, and identifies fixtures by stable employee UUID. Reruns preserve existing records, including edited profiles and added salary revisions. If a new fixture's code or email belongs to a different employee, the transaction rolls back.

The seed adds exactly 10,000 employees to a fresh database. It spans Engineering, Finance, Operations, People, Sales, and Support. The annual salary bands are illustrative and expressed in local currency.

| Country | Currency | Annual band |
| --- | --- | ---: |
| India | INR | 450,000–3,500,000 |
| United States | USD | 50,000–190,000 |
| United Kingdom | GBP | 28,000–125,000 |
| Germany | EUR | 36,000–120,000 |
| Singapore | SGD | 42,000–170,000 |
| Australia | AUD | 60,000–180,000 |

The fixture contains 9,500 active and 500 inactive employees. As of December 31, 2026 UTC, 9,700 have two effective salary records, 200 have a future-only record, and 100 have no salary history. Another 500 employees have a scheduled raise, for 700 future records in all. The fixed effective dates fall in 2024, 2026, and 2028. The application uses the actual UTC date, so the scheduled records begin taking effect in 2028.

Verification on two fresh PostgreSQL 17 databases created 10,000 employees and 20,100 salary records on each first run. Each rerun created zero rows. Ordered exports of employee identities, master data names and codes, salary values and dates, and HR authorship matched across `Pacific/Kiritimati` and `Pacific/Honolulu`. The 56 PostgreSQL integration tests passed, including checks for salary validity, foreign-key relationships, rollback on a conflicting email, concurrent seeding, and preservation of existing records. All 124 backend unit and HTTP tests, lint, typecheck, and build also passed.

## Render and Neon demo deployment

The demo is live at [Salary Management](https://incubyte-salary-web.onrender.com). The [API health endpoint](https://incubyte-salary-api-tzb0.onrender.com/health) runs on a Render Free Web Service in Singapore, close to the existing Neon project. Both Render services deployed commit `7a5e972` from `main`. The dedicated `salary_demo` database uses PostgreSQL 18 and contains 10,000 synthetic employees and 20,100 salary revisions. Authorized reviewers can sign in as `hr-demo@example.test` using the password provided privately by the operator.

Live HTTP checks passed for SPA deep links, CORS, HR sign-in, the seeded directory, exact salary display data, six separate analytics currencies, read-only CSV preview, and full CSV export. These checks left the seeded counts intact.

### Recreate the demo environment

After review and approval, make the reviewed commit available on `main`. Use a Render Static Site, a Render Free Web Service in Oregon, and a dedicated Neon Free PostgreSQL 17 project. The database and HR account are for synthetic demonstration data. Use the same reviewed revision for the operator commands and both Render services.

### 1. Prepare Neon and apply the migrations

1. In the Neon Console, create a **Free** project with **PostgreSQL 17**, preferably in AWS US West (Oregon), close to Render. Create a database named `salary_demo`. Select its intended branch and database in the **Connect** dialog. Copy the database owner's connection URI with **Connection pooling** off. Keep `sslmode=require` in the Prisma CLI URL and add `sslaccept=strict` and `connect_timeout=30`. Store the URI in your password manager. [Neon pooling and direct connections](https://neon.com/docs/connect/connection-pooling)
2. From the reviewed checkout on a trusted workstation, use Node 24 and npm 11. Install and build before loading the owner credential. Paste the direct URI into the hidden Bash prompt. Prisma CLI prefers `MIGRATION_DATABASE_URL` and falls back to `DATABASE_URL` for local Docker. Only the trusted workstation needs the owner URI.

   ```bash
   npm --prefix backend ci --include=dev && npm --prefix backend run build && bash <<'DEMO_SETUP'
   set -euo pipefail
   IFS= read -rs -p 'Neon direct owner URI for salary_demo: ' MIGRATION_DATABASE_URL < /dev/tty
   printf '\n' >&2
   export MIGRATION_DATABASE_URL
   node <<'VALIDATE_URL'
   const url = URL.parse(process.env.MIGRATION_DATABASE_URL)
   if (url?.protocol !== 'postgresql:' || url.pathname !== '/salary_demo' ||
       !url.hostname.endsWith('.neon.tech') || url.hostname.includes('-pooler.') ||
       url.searchParams.get('sslmode') !== 'require' || url.searchParams.get('sslaccept') !== 'strict') {
     console.error('Use the direct Neon URI for salary_demo with sslmode=require and sslaccept=strict.')
     process.exitCode = 1
   }
   VALIDATE_URL
   npm --prefix backend run db:deploy
   npm --prefix backend run db:status

   export DATABASE_URL="$MIGRATION_DATABASE_URL"
   IFS= read -rs -p 'Unique demo HR password (15 to 128 characters): ' demo_hr_password < /dev/tty
   printf '\n' >&2
   printf '%s\n' "$demo_hr_password" | npm --silent --prefix backend run hr:provision -- --name 'Demo HR' --email hr-demo@example.test
   unset demo_hr_password
   NODE_ENV=development npm --prefix backend run db:seed -- --confirm-synthetic
   DEMO_SETUP
   ```

   Run the provisioning and seed block once against the new `salary_demo` database. A new database should have **10,000 employees and 20,100 salary revisions** after seeding. Confirm those counts in the Neon SQL Editor before testing with new records. The seed command requires explicit confirmation, refuses `NODE_ENV=production`, and preserves seeded records on repeat runs. If provisioning already succeeded, run only the seed command with the verified owner URI in `DATABASE_URL` from the workstation. Store the demo HR password in a password manager and share it privately with authorized reviewers.

3. Create a limited login for the Web Service. Connect with PostgreSQL 17 or newer `psql` from the workstation, replacing `DIRECT_NEON_HOST` and `NEON_OWNER_ROLE` with the host and role shown in the Neon Connect dialog. Enter the owner password when prompted. Execute the grants only in `salary_demo`. The `\password` prompt sets the runtime password without putting it in the SQL history. [Neon role guidance](https://neon.com/docs/security/security-overview)

   ```sh
   PGSSLMODE=verify-full PGSSLROOTCERT=system psql -X -W -h DIRECT_NEON_HOST -p 5432 -U NEON_OWNER_ROLE -d salary_demo
   ```

   ```sql
   CREATE ROLE salary_runtime LOGIN;
   \password salary_runtime
   GRANT CONNECT ON DATABASE salary_demo TO salary_runtime;
   GRANT USAGE ON SCHEMA public TO salary_runtime;
   GRANT SELECT ON public."User", public."Department", public."Country" TO salary_runtime;
   GRANT SELECT, INSERT, UPDATE ON public."Employee" TO salary_runtime;
   GRANT SELECT, INSERT ON public."SalaryRecord" TO salary_runtime;
   SELECT (SELECT count(*) FROM public."Employee") AS employees,
          (SELECT count(*) FROM public."SalaryRecord") AS salary_revisions;
   ```

4. Copy or assemble the pooled URI using the `salary_runtime` role, its URL-encoded password, the hostname shown with **Connection pooling** on, and `/salary_demo?sslmode=verify-full&connect_timeout=30`. Keep it private. Only this URI goes in Render's `DATABASE_URL`.

For subsequent releases, verify the branch and database, review the pending migration SQL, and apply it from the trusted workstation with `db:deploy` and `db:status` before manually deploying the compatible application revision. Apply any new runtime grants before starting the new API. If a migration fails, stop the release and investigate the failure before retrying. Render Free Web Services lack a pre-deploy command. Build and start run without database migrations, provisioning, or seeding. [Render Blueprint command reference](https://render.com/docs/blueprint-spec)

### 2. Create the Render services

Use the dashboard sequence below to obtain the actual service URLs. The root [`render.yaml`](render.yaml) provides equivalent Blueprint settings with automatic deploys off. If using a new Blueprint instead, review its two service entries before selecting **Deploy Blueprint**. Supply the same settings listed below. Use `https://pending.invalid` for either cross-service origin until the dashboards report the real URLs, then replace it and manually deploy the affected service. [Render first deployment](https://render.com/docs/your-first-deploy)

1. Select **New → Static Site**, connect the repository and select `main`. Use `incubyte-salary-web` as the service name, root directory `frontend`, build command `npm ci --include=dev && npm run build`, and publish directory `dist`. Set `NODE_VERSION=24.24.0` and temporarily set `VITE_API_BASE_URL=https://pending.invalid`. Set **Auto-Deploy** to **Off**. Create the site and copy its actual HTTPS URL. Under **Redirects/Rewrites**, add **Rewrite** from `/*` to `/index.html` for direct SPA route requests. [Render static rewrites](https://render.com/docs/redirects-rewrites)
2. Select **New → Web Service**, connect the same repository and select `main`. Use `incubyte-salary-api`, runtime **Node**, region **Oregon**, instance type **Free**, and root directory `backend`. Set build command `npm ci --include=dev && npm run build`, start command `npm start`, health check path `/health`, and **Auto-Deploy** to **Off**. Add the environment variables below. Create the service and copy its actual HTTPS URL. Render provides `PORT`. The API binds to `0.0.0.0` when `NODE_ENV=production`. [Render Blueprint configuration](https://render.com/docs/blueprint-spec)

   | Variable | Value |
   | --- | --- |
   | `NODE_VERSION` | `24.24.0` |
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | Pooled Neon URI for `salary_runtime`, with `sslmode=verify-full` |
   | `JWT_SECRET` | A fresh 64-character hex value from `openssl rand -hex 32` |
   | `FRONTEND_ORIGIN` | Exact Static Site HTTPS origin as shown by Render, without a trailing slash |

3. In the Static Site's **Environment** settings, set `VITE_API_BASE_URL` to the actual Web Service HTTPS origin, without `/api`, and save and redeploy the site. Vite embeds this public setting at build time. Keep `JWT_SECRET`, both database URLs, and the HR password out of frontend variables, Git, screenshots and logs.

### 3. Verify the live demo

- Open `https://<api-host>/health` and expect `{"status":"ok"}`. An unauthenticated request to `https://<api-host>/employees` should return HTTP 401. Health checks verify process liveness. The sign-in and directory checks exercise database connectivity.
- Send an `OPTIONS` request to `/employees` with `Origin` set to the exact frontend origin, `Access-Control-Request-Method: GET` and `Access-Control-Request-Headers: authorization`. Expect HTTP 204 and an `Access-Control-Allow-Origin` matching the frontend. Repeat with `Origin: https://other.example.test` and verify that no allowed-origin header is returned.
- Open `https://<frontend-host>/employees` directly and sign in as `hr-demo@example.test`. Verify the deep link resumes, the fresh directory has 10,000 employees, analytics reports currencies separately, and a CSV export downloads. Use a uniquely named synthetic employee to verify creation, a salary revision, and CSV preview and commit. Sign out and verify that opening a protected route prompts for sign-in again.

### Free-tier limits and verification status

Render Free Web Services spin down after about 15 minutes idle and can take about a minute to wake. The instance filesystem is ephemeral. Static site and API builds and traffic count against the workspace's included usage. Login throttling is in-memory and uses the connection IP, so requests through the hosting proxy can share the same five-attempt window. Neon Free scales compute to zero after five minutes of inactivity and has compute, storage and transfer allowances. Check usage in both dashboards and allow for cold starts during the demo. [Render Free limits](https://render.com/docs/free) · [Neon Free plans](https://neon.com/docs/introduction/plans) · [Neon scale to zero](https://neon.com/docs/introduction/scale-to-zero)

Preparation verification passed 38 focused backend tests, 8 frontend sign-in and session tests, lint and typechecks. Both Render build commands passed from clean temporary copies. The frontend build embedded a test HTTPS API origin, and the Blueprint passed Render's published JSON Schema validation. A local PostgreSQL 17 rehearsal verified direct migration URL precedence, schema status, HR provisioning, both seed guards, and the exact fixture counts. The built production API listened on the configured wildcard port and passed login, directory, salary, analytics and CSV checks with the restricted runtime role.

## Verify the project

```sh
for project in backend frontend; do
  npm --prefix "$project" run lint &&
  npm --prefix "$project" run typecheck &&
  npm --prefix "$project" test &&
  npm --prefix "$project" run build || exit 1
done
```

Run the PostgreSQL integration suite from the repository root with Docker running.

```sh
npm --prefix backend run test:db
```

Each run creates a fresh Compose project with a temporary PostgreSQL volume, a generated password, and an ephemeral loopback port. The runner applies the migrations before running Jest and removes the test resources afterward.

T02 verification on 2026-12-30 passed all 28 PostgreSQL integration tests and the backend health test. The integration suite verified exact decimal and date storage, rejected invalid amounts, broken foreign keys, duplicate identifiers, and duplicate employee/effective-date pairs, and confirmed that restricted parent deletes preserve employee and salary records. Backend clean install, Prisma schema validation and formatting, lint, typecheck, and build passed. A second migration deployment reported no pending migrations, and a deliberate schema conflict verified rollback in a disposable database.
