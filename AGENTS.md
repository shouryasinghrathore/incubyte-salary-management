# Coding agent instructions

## Scope and context
- REQUIREMENTS.md defines the approved scope; ARCHITECTURE.md defines design decisions; TASKS.md tracks milestones.
- Read only the relevant sections and files for the requested task. Inspect existing code before editing; avoid unrelated scans, repeated explanations, and speculative rewrites.
- Work on one requested task at a time. If a business rule or architecture decision is unclear, ask before implementing it. Do not add unrequested features, dependencies, or services.

## Engineering
- Use the agreed TypeScript/NestJS/Prisma/PostgreSQL and React/Vite/MUI stack; follow existing naming and module boundaries.
- Keep controllers thin, business rules in services, and database queries in repositories. Prefer simple abstractions.
- Preserve salary revisions and use effective dates for current salary; never mix currencies in analytics or use floating-point arithmetic for exact monetary calculations.
- Validate inputs, enforce database constraints, protect HR data and secrets, and use synthetic data only.
- Follow TDD for core behavior: write meaningful failing tests, make them pass, then refactor. Use deterministic clocks and fixtures; test persistence/constraints against a test database where appropriate.

## Task completion
- Run relevant tests, type checks and lint; report actual outcomes. Never weaken or skip tests to make a build pass.
- Keep changes focused and reviewable; do not modify unrelated files or push/commit without approval.
- Update TASKS.md only for verified completion. Keep an accurate AI_WORKFLOW.md entry of prompts, outcomes, review findings and decisions; never invent test results or human review.
- End with a concise summary, changed files, verification results, assumptions and remaining issues. Stop after the requested task.
