# ADR 0001: App stack and test runner

Status: accepted (phase 1)

## Context

The lab needs a small app that exists only to carry seeded vulnerabilities and to be scanned, built and deployed by the pipeline. Every dependency the app has becomes a finding that later phases must triage (dependency scanning in phase 3, SBOM in phase 6), and every native module complicates the container image. The stack therefore should be well known and as small as possible.

## Decision

- Node.js 24 LTS with ES modules.
- Express 5 as the only runtime dependency.
- `node:sqlite` (built into Node) for storage.
- `node:test` as the test runner, with native `fetch` against the app on an ephemeral port and an in-memory database.
- ESLint (flat config, `@eslint/js` recommended rules) as the only dev tooling.

## Alternatives considered

- **Vitest + supertest + better-sqlite3.** The familiar industry stack, but it adds many dependencies and a native module that must be compiled in the image. Rejected for the larger dependency tree.
- **Jest.** Also widely used, with the same cost: a large dev dependency tree for what `node:test` already does.
- **Enterprise option.** The plan's tool catalog has no test-runner row, because test tooling is almost always free. What enterprises add is the layer around it: shared CI templates and required pipeline stages that every team's tests run through. That is the territory of reusable workflows (phase 4) and rulesets (phase 2).

## Consequences

- Small dependency tree: fewer and clearer scanner findings in phase 3.
- No native compilation, so the Docker image builds fast on any platform.
- `node:sqlite` is still experimental and prints an `ExperimentalWarning`; its API may change between Node releases.
- `node:test` is less common in job listings than Jest or Vitest; the concepts (assertions, test isolation, CI gating) transfer directly.
