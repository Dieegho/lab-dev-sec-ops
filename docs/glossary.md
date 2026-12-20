# Glossary

- **ADR (Architecture Decision Record):** a short document recording one decision, its context, the alternatives considered and the consequences.
- **CI (Continuous Integration):** automatically building and testing every change, here with GitHub Actions on each pull request.
- **Parameterized query:** an SQL statement where user input is passed as a bound value, never concatenated into the SQL text, so input cannot change the query's structure.
- **Regression test:** a test that encodes a past bug or attack so that reintroducing it makes CI fail.
- **SQL injection:** an attack where crafted input alters an SQL query (for example `' OR '1'='1` makes a `WHERE` clause always true). OWASP A03.
- **STRIDE:** a threat classification: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.
- **Threat model:** a structured list of what could go wrong with a system, which assets it affects and how each threat is mitigated.
