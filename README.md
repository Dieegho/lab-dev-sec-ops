# lab-DevSecOps

A personal DevSecOps learning lab: a minimal Node.js notes API wrapped in a GitHub Actions pipeline that adds one security layer per phase, using only free and open source tools. AWS is emulated locally; nothing here costs money.

Vulnerabilities are seeded in pull requests from `demo-vulnerabilities/phase-N` branches. The pipeline must detect and block them. They are never merged into `main`.

The full plan is in [`docs/plan.md`](docs/plan.md) (in Spanish). Rules for working in the repo are in [`CLAUDE.md`](CLAUDE.md).

## Phases

| Phase | Focus | Note |
| --- | --- | --- |
| 1 | Base: app, tests, Dockerfile, CI | [phase-01](docs/phases/phase-01.md) |
| 2 to 6 | Core: repo hardening, code and dependency scanning, GitHub environments, IaC, supply chain | planned in the plan |
| 7 to 10 | Extension | planned in the plan |

Also: [ADRs](docs/adr/), [threat model](docs/threat-model.md), [glossary](docs/glossary.md).

## Run it

Requires Node.js 24 or newer and, for the image, Docker.

```sh
cd app
npm ci
npm test            # tests
npm run lint        # lint
npm start           # API on http://localhost:3000 (PORT, DB_PATH to override)
docker build -t lab-app .
docker run --rm -p 3000:3000 lab-app
```

Endpoints: `GET /health`, `POST /notes` (`{"title": "...", "body": "..."}`), `GET /notes?q=<text>`.

## Resumen en español

Laboratorio personal de DevSecOps: una API de notas mínima en Node.js dentro de un pipeline de GitHub Actions que agrega una capa de seguridad por fase, solo con herramientas gratuitas y de código abierto. AWS se emula en local y no tiene costo. Las vulnerabilidades se siembran en pull requests de ramas `demo-vulnerabilities/phase-N`, el pipeline debe detectarlas y bloquearlas, y nunca se integran en `main`. La fase 1 deja la base: app, tests, Dockerfile y CI, más el modelo de amenazas, el glosario y el primer ADR. El plan completo está en `docs/plan.md`.
