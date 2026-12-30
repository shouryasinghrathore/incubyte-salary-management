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
