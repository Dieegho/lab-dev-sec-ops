# CLAUDE.md

Personal DevSecOps learning lab: a minimal Node.js app wrapped in a GitHub Actions pipeline that adds one security layer per phase, using only free and open source tools. AWS is emulated locally; nothing here costs money.

The full plan lives in `docs/plan.md`. Read it before starting any phase.

## Principles

- This is a one-person lab. One GitHub account, no paid services, no second reviewer account.
- When there are two ways to do something, choose the simpler one that still teaches the concept.
- The app is intentionally small. The goal is learning DevSecOps, not application development. Do not add features the current phase does not need.
- Every security control must block, not just report. Never disable or weaken a failing check to make CI green; fix the cause or record a justified, dated exception.
- No real data, ever: no real credentials, AWS account IDs, internal company names or personal data. The repo is public.

## How we work

- One phase at a time. Do not implement anything from a later phase, even if it seems convenient.
- Each phase starts with a short spec in `docs/phases/phase-NN.md` (scope, what to seed, exit criteria), then an implementation plan, then execution.
- A phase is done when: a vulnerability or misconfiguration was seeded, the pipeline detected and blocked it, the fix is documented in the phase note, and every new tool has an ADR. The phase note also states which threat from the threat model the phase mitigates.
- This is a learning lab: when adding a security control, briefly explain what it protects against and why it is placed at that point of the pipeline.
- For "why" and "how does this work" questions, the read-only `teacher` agent (`.claude/agents/teacher.md`) explains and suggests improvements without touching code; with the user's approval it saves the Q&A to `docs/learnings/`.
- Talk to the user in Spanish. Everything committed to the repo (code, comments, docs, commit messages) is in English, except `docs/learnings/`.

## Git

- Never commit, push, merge, or open pull requests on your own. The user does all of that by hand, so every step of the pipeline is learned, not automated away.
- When a change is ready, stop and propose: the files changed, a suggested branch name and a suggested commit message. Then wait.
- These limits are also enforced in `.claude/settings.json`; do not try to work around them.

## Documentation

- ADRs: `docs/adr/NNNN-short-title.md`, one per tool or significant decision. Sections: Context, Decision, Alternatives considered (include the enterprise option from the plan's catalog), Consequences. Read existing ADRs before proposing a change that touches them; add a new ADR to supersede one instead of rewriting it.
- Glossary: `docs/glossary.md`. Add every new security term the first time it appears (e.g. SAST, SBOM, VEX, OIDC). Keep entries to one or two lines.
- Phase notes: `docs/phases/phase-NN.md`.
- Implementation plans: `docs/plans/YYYY-MM-DD-phase-NN.md`.
- Threat model: `docs/threat-model.md`, a STRIDE table in Markdown. Update it when a phase changes the attack surface.
- Learnings: `docs/learnings/YYYY-MM-DD-topic.md`, the user's questions and the answers, one file per session, in Spanish.

## Seeded vulnerabilities

- Seeded vulnerabilities live only in pull requests from branches named `demo-vulnerabilities/phase-N`. They are never merged into `main`.
- Mark seeded code with a comment `INTENTIONALLY VULNERABLE (phase N)`.
- Fake secrets must use obviously fictitious patterns so GitHub push protection does not block the push. Never generate something that could be a real credential.

## GitHub Actions conventions

- One workflow file per topic in `.github/workflows/`.
- `permissions:` set explicitly per job, read-only by default.
- Third-party actions pinned to a full commit SHA, with the version in a comment.
- No untrusted input (`github.event.*`) interpolated directly into `run:` steps; pass it through `env:`.
- A final aggregator job is the only required status check, so jobs skipped by path filters never leave a PR stuck as pending.
- The container image is built and scanned in the PR; after merge the same image is signed, published once to GHCR and promoted by digest, never by tag.

## Stack defaults

- Node.js LTS, Express, SQLite. Test runner decided in the phase 1 ADR.
- Trivy is the backbone scanner (dependencies, image, IaC, licenses, SBOM). Add another tool only when it covers something Trivy does not, and record why in an ADR.
- CodeQL for SAST, Gitleaks for secrets, Checkov for IaC policy, Terraform for infrastructure, LocalStack for AWS emulation.

## Repository layout

```
app/          Node.js API, tests, Dockerfile
infra/aws/    Terraform (phase 5)
infra/github/ GitHub repo settings as code, imported in phase 5
k8s/          Helm chart and manifests (phase 8, optional)
policies/     Conftest/OPA and Kyverno rules
docs/         plan, ADRs, phase notes, glossary, threat model
.github/      workflows, dependabot.yml, CODEOWNERS
```

## Commands

Run from `app/`:

```sh
npm ci                       # install
npm test                     # node --test (SQLite ExperimentalWarning is expected)
npm run lint                 # eslint .
npm start                    # run locally on :3000 (PORT, DB_PATH)
docker build -t lab-app .    # build the image
```

Check workflows locally: `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:latest`.
