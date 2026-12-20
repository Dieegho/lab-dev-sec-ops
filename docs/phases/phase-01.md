# Phase 1: Base

Status: done (2026-12-20)

## Intent

Lay the foundation every later phase builds on: a minimal Node.js notes API, its tests, a container image and a simple CI workflow that runs on every pull request. The phase also opens the project's living documents (first ADR, threat model, glossary, README).

The security lesson of this phase: **tests are the first security gate**. Before any scanner exists, a regression test can encode an attack and block the pull request that reintroduces it.

## Scope

- `app/`: Express API backed by SQLite with three endpoints:
  - `GET /health` returns `{ "status": "ok" }`.
  - `POST /notes` with JSON `{ "title": string, "body": string }` creates a note and returns it with `201`. Input validation at the trust boundary: `title` is a non-empty string of at most 200 characters, `body` is a string of at most 5000 characters; anything else returns `400`.
  - `GET /notes?q=<text>` lists notes whose title contains `q` (all notes when `q` is absent), using a **parameterized query**.
- Tests with `node:test` and native `fetch` against the app listening on an ephemeral port, using an in-memory database. They include a security regression test: searching for `' OR '1'='1` must return no notes.
- Lint with ESLint (flat config, `@eslint/js` recommended rules).
- `app/Dockerfile`: `node:24-alpine`, `npm ci --omit=dev`, runs as the non-root `node` user.
- `.github/workflows/ci.yml` on `pull_request` and `push` to `main`, with jobs `lint`, `test`, `build` (`docker build`, never pushed) and an aggregator job `ci-ok` that always runs and fails if any other job did not succeed. Explicit read-only `permissions:`, third-party actions pinned to a commit SHA.
- Docs: `docs/adr/0001-app-stack-and-test-runner.md`, `docs/threat-model.md`, `docs/glossary.md`, `README.md` (English, with a Spanish summary), and the Commands section of `CLAUDE.md`.

## Non-goals

Anything from later phases: secret scanning, Dependabot, Hadolint, rulesets and required checks (phase 2); CodeQL, Trivy, SARIF (phase 3); publishing images, environments (phase 4); hardened base images, SBOM, signing (phase 6). No authentication, no update or delete endpoints, no pagination.

## Approaches considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| A. Node built-ins: `node:test`, native `fetch`, `node:sqlite`; Express is the only runtime dependency | Minimal dependency tree (fewer and clearer findings in phase 3), no native compilation in the image. `node:test` is less common in job listings; `node:sqlite` still prints an experimental warning. | **Chosen** |
| B. Vitest, supertest, `better-sqlite3` | Familiar industry stack, but more dependencies and a native module to compile in the image. | Rejected |

Seeded issue options considered: SQL injection caught by a test (chosen), `eval()` caught by ESLint `no-eval` (too weak a lesson), unvalidated input crashing the app (harder to map to STRIDE).

## Seeded vulnerability

- **What:** in branch `demo-vulnerabilities/phase-1`, the `GET /notes?q=` handler builds its SQL by string concatenation, marked `INTENTIONALLY VULNERABLE (phase 1)`.
- **Attack:** `q=' OR '1'='1` breaks out of the string literal and rewrites the query; the resulting `LIKE '%'` matches every title, so every note is returned (OWASP A03 Injection).
- **Detection:** the security regression test fails, so the `test` job fails, so `ci-ok` fails. The pull request stays open and red as evidence; it is never merged.
- **Fix:** the parameterized query that lives in `main` (`WHERE title LIKE ?` with a bound value).
- **Limitation, stated honestly:** in phase 1 nothing *enforces* the red check; a required status check arrives with rulesets in phase 2. The test detects the problem, and the red PR shows it.
- **Limitation on impact:** the API has no authentication and `GET /notes` already returns every note (threat T9, accepted), so in this app the injection reveals nothing that was not public. The lesson is the pattern: in a multi-user app the query would carry an owner filter (`WHERE owner = ? AND title LIKE …`), and a payload such as `' OR 1=1 --` would bypass it and return every user's notes.

## Threat mitigated

Threat model entry T1: Information disclosure through SQL injection in the notes search.

## Exit criteria

- [x] PR to `main` with the app, tests, Dockerfile, CI and docs: `ci-ok` green.
- [x] PR from `demo-vulnerabilities/phase-1` with the seeded injection: `test` and `ci-ok` red, left open.
- [x] ADR 0001 records the stack and test runner, including the enterprise alternative.
- [x] Threat model, glossary and README exist; this note links the demo PR and records the result.

## Left to the builder

Exact file layout inside `app/`, test structure, and the pinned SHA of each action (resolved at implementation time).

## Result

- **Base:** [PR #1](https://github.com/Dieegho/lab-dev-sec-ops/pull/1) merged into `main` with `lint`, `test`, `build` and `ci-ok` green.
- **Seeded demo:** [PR #5](https://github.com/Dieegho/lab-dev-sec-ops/pull/5) replaces the bound query with `` `SELECT * FROM notes WHERE title LIKE '%${q}%'` ``. Locally and in CI, 10 of 11 tests pass; only `GET /notes does not leak notes through SQL injection` fails. `test` and `ci-ok` are red, `lint` and `build` are green. The PR stays open and is never merged.
- **Fix:** none needed on `main`; the parameterized query (`LIKE '%' || ? || '%'` with a bound value) is the fix, and the regression test keeps it from coming back.

What the run taught:

- A test that encodes the attack is a real security gate: it caught the injection before any scanner exists.
- ESLint stayed green on the vulnerable code. Linters check style and simple patterns, not data flow from input to query; that gap is what SAST (CodeQL, phase 3) covers.
- The red check informs but does not block: GitHub still allows merging PR #5. Making `ci-ok` a required check is phase 2.
