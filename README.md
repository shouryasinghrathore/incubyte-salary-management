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
