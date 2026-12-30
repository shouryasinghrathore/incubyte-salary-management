# Salary Management

## Prerequisites

Install Node.js 24 LTS, npm 11 and Docker with Compose. The repository includes an `.nvmrc` for use with nvm.

## Local PostgreSQL

From the repository root, copy the environment template and set a local password in the ignored `.env` file. To generate a password, run `openssl rand -hex 24`.

```sh
cp .env.example .env
# Set POSTGRES_PASSWORD in .env before running Compose.
docker compose up -d --wait
```

PostgreSQL is available at `127.0.0.1:5432` by default. Set `POSTGRES_PORT` in `.env` if that port is occupied. Run `docker compose down` to stop the database and retain its data. PostgreSQL applies the initialization credentials when it first creates the data volume.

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

## Verify the scaffold

```sh
for project in backend frontend; do
  npm --prefix "$project" run lint &&
  npm --prefix "$project" run typecheck &&
  npm --prefix "$project" test &&
  npm --prefix "$project" run build || exit 1
done
```
