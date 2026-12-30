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

Run each block in a separate terminal from the repository root.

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

The endpoint returns `{"status":"ok"}` when the API is running and works independently of PostgreSQL.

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
