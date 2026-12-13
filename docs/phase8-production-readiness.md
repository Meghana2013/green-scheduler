# Production readiness — fixed release gates
Baseline: Phase 7 workflow 49138192279, commit 96df950. No production access or deployment authorized.
## P0 release blockers
- [ ] Owner rotates exposed credentials and verifies revocation; never inspect secret values or rewrite main without authorization.
- [ ] Dry-run legacy ownership migration on synthetic data; reconciliation, backup, rollback and operator approval.
- [ ] Transactional authorization for all mutations, including cluster patch, cancellation, scheduler, settings, subscription and carbon; deterministic race tests and actual route matrix.
- [ ] Strong versioned password hashing, legacy upgrade, bounded resource use, authentication abuse tests; MFA/recovery decision and distributed throttling.
- [ ] Production configuration validation, trusted proxy/TLS policy, least-privilege database credentials and secret injection.
## P1 operational gates
- [ ] Audit integrity/export safety, durable transactional audit/outbox, key rotation and immutable retention.
- [ ] Graceful shutdown, readiness, timeouts, structured redacted logging, metrics and alerting.
- [ ] Isolated backup/restore and recovery drill with explicit RPO/RTO.
- [ ] Bounded load, stress and soak tests with agreed budgets; no production capacity claims from CI.
- [ ] Kubernetes isolated integration and ownership/lifecycle safety; live access requires separate approval.
- [ ] Staging deployment and rollback rehearsal; actual deployment requires separate approval.
## P2 commercial gates
- [ ] Email, payment and carbon provider contract tests with local mocks; external activation separately authorized.
- [ ] Final evidence review, documented exceptions, release owner approval.
## Initial implementation
Versioned scrypt N=131072 with legacy verification and opportunistic login upgrade, per-process two-derivation cap; audit case normalization and fail-closed CSV export on invalid signatures. Tests added; CI pending. Cap is not distributed throttling; legacy upgrade race and capacity benchmark require further validation. Audit read remains diagnostic, persistence remains best effort. No production secrets accessed.
