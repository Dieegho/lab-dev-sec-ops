# Threat model

A lightweight STRIDE table. Updated whenever a phase changes the attack surface. Status says which phase mitigates each threat.

## Assets

- **Notes data** (SQLite database): confidentiality and integrity of titles and bodies.
- **Source code and CI pipeline**: integrity of what gets built and published.
- **Container image**: integrity of what gets deployed.
- **Credentials and secrets**: GitHub tokens, cloud roles (introduced in later phases).

## STRIDE

| ID | Category | Threat | Asset | Status |
| --- | --- | --- | --- | --- |
| T1 | Information disclosure | SQL injection in `GET /notes?q=` can read data outside the query's intent (e.g. `UNION SELECT`). Impact is low today because all notes are public (see T9); in a multi-user app it would bypass the owner filter. Stacked statements such as `; DELETE` do not run, because `node:sqlite` prepares a single statement | Notes data | Mitigated in phase 1: parameterized query plus a regression test that blocks the PR |
| T2 | Information disclosure | Secrets committed to the repository | Credentials and secrets | Future phase 2 |
| T3 | Tampering | Vulnerable or malicious dependency enters the app | Source code, container image | Future phases 2 and 3 |
| T4 | Tampering | Unreviewed or unscanned code merged into `main` | Source code and CI pipeline | Future phase 2 |
| T5 | Tampering / Elevation of privilege | Compromised or tampered image reaches an environment | Container image | Future phases 4 and 6 |
| T6 | Spoofing / Elevation of privilege | Over-permissive CI token or cloud role | CI pipeline, credentials | Future phases 4 and 5 |
| T7 | Denial of service | Oversized or malformed input crashes the API | Notes data (availability) | Partly mitigated in phase 1: input length limits and JSON validation return 400 |
| T8 | Repudiation | No audit trail of who changed what | Source code and CI pipeline | Out of scope for now |
| T9 | Spoofing / Information disclosure | The API has no authentication: anyone can read and create notes | Notes data | Accepted risk, out of scope by design: the lab app has no users |
