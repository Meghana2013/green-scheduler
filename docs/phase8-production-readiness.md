# Production readiness — fixed release gates
Baseline: Phase 7 workflow 49138192279, commit 96df950. No production access or deployment authorized.
## P0 release blockers
- [ ] Owner rotates exposed credentials and verifies revocation; never inspect secret values or rewrite main without authorization.
- [ ] Dry-run legacy ownership migration on synthetic data; reconciliation, backup, rollback and operator approval.
- [x] Transactional authorization for all mutations, including cluster patch, cancellation, scheduler, settings, subscription and carbon; deterministic race tests and actual route matrix.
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

## Verified initial security run 49138540589 (57a0dd3)
69 backend, 8 integration, 7 frontend passes (83 unique), zero failures; legacy hash compatibility and tampered CSV rejection passed; browser suite passed. Build 535 ms, health p95 1.69 ms, authenticated reads p95 16.07 ms (12 at concurrency 4), strict audits zero findings.
## Transactional authorization candidate
Organization lock before subscription/resource writes for cluster creation and patch, workload cancellation and scheduling, settings and subscription requests, carbon persistence per reading. Scheduler and carbon batches are not atomic as a whole: earlier authorized commits remain after later revocation. Provider lookup occurs outside transaction. Internal scheduler functions retain optional authorization for trusted test/internal callers; external routes supply it. Legacy login and overload tests, case variant audit test added. CI pending; deterministic race coverage beyond existing cluster creation remains open, as do session revocation races and entitlement expiry races.

Workflow 49139030324 failed two integration assertions: audit fixture counted security.denied alongside cluster.create; billing fixture lacked persisted organization and membership. Corrective tests filter the intended audit action, create actual membership, and assert stale admin claims are denied after downgrade. Production authorization unchanged. Reverification pending.

Workflow 49139210838 passed database integration and frontend compilation but browser retry timed out waiting for Saved; final audits skipped. Onboarding background load errors now have a separate status from mutation results; browser retry explicitly asserts HTTP 200 and response ok before checking UI. Root cause of prior timeout not conclusively established; rerun required.

## Verified run 49139513636 (58990e8)
70 backend, 8 integration, 7 frontend passes (84 unique), zero failures; browser retry and authorization passed, build 880 ms, health p95 1.92 ms, authenticated reads p95 16.98 ms (12 at concurrency 4); strict audits zero findings. Source confirms legacy login migration and hashing overload assertions.
## Authorization closure candidate
Settings preserves 403, scheduler and carbon perform initial transactional permission checks even for empty batches; carbon accepts injected local provider. Added actual router tests with persisted membership, deterministic pre-lock revocation and downgrade for six endpoints, cross-tenant resource denial and shared transaction rollback. CI pending. Tests use synthetic identity middleware and direct transactional membership changes, not full server or actual team route for each race. Session revocation, entitlement expiry, per-endpoint injected write rollback and full actual server matrix remain open. Migration deferred.

## Verified run 49139872406 (ba95617)
70 backend, 9 integration, 7 frontend passes (85 unique), zero failures; twelve membership race scenarios, cross-tenant resource checks and shared rollback passed. Build 789 ms; health p95 2.05 ms; authenticated reads p95 19.90 ms (12 at concurrency 4); strict audits zero findings.
## Identity and entitlement candidate
Transactional user and session write locks precede organization and subscription locks; account disabling and logout conflict with protected writes. Active subscription rechecked for operating mutations, cancellation and upgrade requests deliberately exempt. Organization transactions also lock identity. Authenticated router tests added for session deletion, disabling and expiry before lock; CI pending. Wall-clock expiry after authorization, endpoint-specific rollback and full actual startup route matrix still require validation. Migration deferred.

## Verified run 49140187446 (fea644f)
70 backend, 9 integration, 7 frontend passes (85 unique), zero failures. Sixteen additional identity/entitlement race scenarios passed; browser verification passed. Build 567 ms; health p95 1.58 ms; authenticated reads p95 16.47 ms (12 at concurrency 4); strict audits zero findings.
## Consolidated authorization acceptance candidate
Six endpoint post-write fault injection tests and actual startup server mutation matrix (five roles, eight routes, invalid session) added. Carbon remains disabled in startup matrix; mocked provider persistence is covered in integration. Authorization linearizes at transactional write locks: revocation committed before lock denies; conflicting revocation after lock waits or retries. Wall-clock expiry is checked at lock acquisition, not a guarantee of validity at commit; each batch item rechecks independently. Cancellation and upgrade requests remain available after subscription expiry. Earlier successful batch items and workload submission before scheduling remain committed. No production capacity claim. Gate remains unchecked until CI evidence reviewed. Migration deferred until then.

Workflow 49140545451 failed in actual server matrix at admin POST clusters (429 rather than 400); six post-write rollback scenarios passed in database integration. Final audits skipped. Corrective candidate stops browser polling after verifying logout, waits for existing 60-second limiter window to expire, and extends synthetic matrix session lifetime. No production limiter changes. CI pending.

## Verified run 49140766430 (b941af1)
70 backend, 9 integration, 7 frontend passes (85 unique), zero failures. Six endpoint rollback scenarios and actual server 40 role plus 8 invalid-session checks passed. Build 588 ms; health p95 1.48 ms; authenticated reads p95 16.93 ms; strict audits zero findings. Defined mutation gate closed within documented lock-time and per-item transaction boundaries; no universal security claim. Carbon provider mocked; startup refresh disabled.
## Legacy migration dry-run candidate
Offline JSON snapshot and explicit per-record mapping only; no database connection or write mode. Reports ownership conflicts, orphan references, duplicate settings/idempotency/readings, unresolved reservations and allocation mismatches. Proposed allocations are diagnostic only, not repair instructions. Synthetic unit tests pending CI. Snapshot must use canonical lowercase ObjectId strings and ISO date strings; no production export authorized. Backup/restore rehearsal, database snapshot extraction, broader legacy schema validation and operator approval remain outstanding.

## Verified run 49141279568 (91421cf)
74 backend, 9 integration, 7 frontend passes (89 unique), zero failures; four offline migration tests passed, actual server matrix passed. Build 572 ms; health p95 1.51 ms; authenticated reads p95 15.21 ms; strict audits zero findings.
## Isolated migration rehearsal candidate
Read-only snapshot transaction, BSON ObjectId/date normalization, deterministic record ordering, additional malformed input checks and synthetic BSON backup copy, transactional apply/rollback and restore test added. CI pending. Snapshot extraction restricted to named test databases; test connection hardcoded loopback. Backup is a five-collection logical copy, not a full MongoDB backup or index/metadata restore. No production migration executable added. Operator acceptance: verify explicit mapping against authoritative ownership, resolve all report issues, approve report digest and source snapshot, freeze writes, independently verify full backup and restore including indexes, rehearse rollback and agree RPO/RTO, obtain release owner approval before any real migration. Synthetic rehearsal alone does not satisfy production approval.

## Verified run 49141829116 (67e7c4d)
77 backend, 10 integration, 7 frontend passes (93 unique), zero failures; isolated BSON snapshot, rollback and restore passed. Build 550 ms; health p95 1.48 ms; authenticated reads p95 16.00 ms; strict audits zero findings. Isolated migration rehearsal accepted; production operator approval and full backup/restore remain open.
## Production configuration candidate
Startup validates before database connection; production requires injected 64+ hex audit key (format/variety check, not entropy proof), HTTPS exact CORS origins, explicit trusted proxy IPs, authenticated TLS MongoDB URI and named application DB. No production dotenv loading. External Kubernetes, automatic carbon, payment and email flags rejected; manual carbon requires key. HTTP rejected behind trusted proxy, HSTS set. Bounded connection/pool/request timeouts; production automatic index and collection creation disabled. Operator must provision indexes/collections separately, restrict ingress to trusted TLS proxy, use a dedicated database-scoped runtime identity with only required CRUD permissions, separate migration/index administration identity, rotate secrets and verify grants independently. URI validation cannot prove privileges, certificate trust or proxy topology. CI pending; real TLS and least privilege rehearsal remain open.

Workflow 49142289272 failed the invalid-configuration matrix with missing expected exception; log did not identify the specific input. Candidate correction explicitly checks URI TLS query flags as well as normalized driver options and requires explicit database path. Added unsafe TLS and missing database tests and assertion diagnostics. No security policy relaxed. CI pending.

Workflow 49142463377 failed because the carbon refresh assertion expected ENABLE_CARBON_REFRESH while the validator correctly rejected missing ELECTRICITY_MAPS_API_KEY. Earlier TLS matrix assertions passed. Corrected expected dependency error and added blank-key and synthetic-key validation cases; no provider calls or runtime policy changes. Strict CI pending.

## Verified run 49142603135 (062f9d6)
81 backend, 10 integration, 7 frontend passes (97 unique), zero failures; configuration matrix and startup redaction passed. Build 818 ms; health p95 6.43 ms; authenticated reads p95 19.64 ms; strict audits zero findings. Application configuration gate accepted; infrastructure TLS, proxy topology, index provisioning, grants and secret rotation remain open.
## Authentication infrastructure candidate
Actual startup uses MongoDB atomic fixed-window IP/account counters with HMAC identifiers and TTL; failures deny authentication, no local fallback in startup. Login compares verified hash and enabled state inside a transaction, updates legacy hash and creates session atomically; competing legacy upgrade may require retry. Logout-all locks identity and deletes sessions transactionally; ordinary logout unchanged. Local router fallback retained for existing fake-model tests only. Fixed-window boundary bursts, unbounded distinct keys until TTL, per-process hash cap and verification route local throttling remain limitations. New AuthThrottle collection and TTL index require provisioning. Recovery decision: disabled until verified delivery, generic response, random single-use hashed token with short expiry, atomic password replacement and all-session revocation, abuse limits and audit. MFA decision: prefer WebAuthn/passkeys with verified origin/RP ID, step-up and recovery codes hashed at rest, replay protection and enrollment/revocation audit; no MFA or recovery endpoints enabled. Synthetic concurrent database tests pending CI. No external delivery.
