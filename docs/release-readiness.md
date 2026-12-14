# Caspian V2 — release candidate evidence and operator handbook

Decision: NO-GO for production. Isolated engineering roadmap only. Baseline 91bf067f3cb84663d5c576a86a0844c56bf3b7de, workflow 49212772127. This document is not owner approval.

## Architecture and claim audit
React/Vite frontend (frontend/src/v2) uses in-memory bearer and organization selection, generation guards and workload idempotency keys (api.js). Express backend/index.cjs mounts authenticated tenant APIs; MongoDB replica-set transactions support identity, organization, quota and allocation locks. Models store tenant ownership, subscriptions, sessions and signed audit events. Scheduler reserves capacity and ranks fresh measured provider readings; no measured emissions savings or trained ML performance claim. Intelligence is advisory statistical logic. Kubernetes execution is disabled in runtime; scoped lifecycle verified in disposable Kind only. Dormant orchestration route includes global audit and unscoped findById: do not enable until tenant authorization and route integration are independently reviewed. Payment/email normalized contracts are standalone mocks, not vendor endpoints. Subscription upgrade only requests a plan. Carbon client mock contract is not vendor certification. Archive and alert policies are fixtures, not deployed services.

Security source review: index mounts shared per-user verification throttle, null delivery adapter, distributed login IP/account counters; runtime rejects MFA, recovery, payment, email, Kubernetes and automatic carbon activation. Auth uses versioned scrypt, hashed session tokens, transactional issuance and revocation. RBAC denies unlisted routes. Transaction authorization is lock-time, not commit-time expiry; batches may partially commit. In-memory frontend token is not an HttpOnly cookie. Audit HTTP outcomes remain best effort; signed records do not imply immutable storage. Commercial contract relies on injected transaction adapter, no durable unique receipt or concurrency proof; event schema and plan-specific price mapping need vendor review. Email retry key stable only for same token; actual route generates token and has cooldown, no durable retry/outbox. Do not claim complete security audit or universal endpoint coverage.

## Evidence ledger
| Workflow | Scope | Unique passes |
|---|---|---:|
| 49202857724 | Disposable Kubernetes | 104 |
| 49204790626 | Security engineering | 106 |
| 49208111641 | Operational fixtures | 108 |
| 49211221981 | Commercial mock contracts | 113 |
| 49212772127 | Isolated staging | 113 |

Latest: 94 backend passes, 12 skipped in default suite, 13 explicit DB integration passes, 7 frontend passes; one overlapping test counted once. Zero failures, zero reported dependency audit findings at run time. Browser and actual API matrix, foreign workspace and cancellation denial, resilience, independent restore, disposable Kubernetes all passed. Health p95 3.63ms; 12 authenticated reads concurrency 4 p95 16.73ms; resilience load p95 52.27ms; same-code configuration recovery 430.11ms; independent restore phase 17.04ms, 100 synthetic records, zero snapshot record loss. Not production SLA, full backup RTO, or version/schema rollback. Historical failures and corrective runs retained in phase8-production-readiness.md.

## Local installation (Windows)
Use fresh checkout of caspian-v2-development, Git, Node 22.12+ (latest patched 22.x), npm, Docker Desktop with Linux containers. Verify node -v and npm -v; restart terminal after install. Never reuse old .env or run seed. In frontend run npm ci, set VITE_API_BASE_URL=http://localhost:5000 in PowerShell with $env:VITE_API_BASE_URL, then npm run dev. Browser localhost:5173. Frontend alone cannot authenticate.

For an isolated backend, use a dedicated local replica-set MongoDB with a fresh database (never Atlas or production). Example in PowerShell:
```powershell
docker run -d --name caspian-preview-mongo -p 127.0.0.1:27028:27017 mongo:8.0 --replSet rs0 --bind_ip_all
docker exec caspian-preview-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```
Wait for primary. In a fresh backend terminal, confirm no .env exists, npm ci --ignore-scripts, then:
```powershell
$env:NODE_ENV="test"
$env:MONGO_URL="mongodb://127.0.0.1:27028/caspian_preview?directConnection=true&replicaSet=rs0"
$env:AUDIT_HMAC_KEY=(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
$env:ALLOWED_ORIGINS="http://localhost:5173"
$env:PORT="5000"
$env:ENABLE_REGISTRATION="false"
$env:ENABLE_K8S="false"
$env:ENABLE_PAYMENTS="false"
$env:ENABLE_EMAIL="false"
$env:ENABLE_CARBON_REFRESH="false"
$env:ENABLE_CARBON_AUTO="false"
$env:ENABLE_INTELLIGENCE="false"
$env:ENABLE_MFA="false"
$env:ENABLE_ACCOUNT_RECOVERY="false"
npm start
```
Check /api/live and /api/ready. No manual account bootstrap supplied; authenticated journey is exercised by CI synthetic fixture. Do not bypass verification or use production credentials. Stop backend before removing only named disposable container; docker rm -f caspian-preview-mongo deletes its local data. These Windows instructions are not independently executed on a Windows machine.

## Deployment and rollback runbook — future approval required
1. Freeze reviewed commit and lockfiles; verify exact SHA, CI and artifact checksums; independently scan secrets and dependencies.
2. Owner provisions isolated staging network, HTTPS trusted proxy, named database, scoped CRUD runtime identity, separate index/migration identity and secret store. Provision collections/indexes separately; verify no legacy audit TTL index. Keep all external features off.
3. Rehearse approved ownership mapping against read-only snapshot; verify signed approval, independent full backup and restore before any migration. Do not execute migration from this handbook.
4. Build frontend with approved API origin, deploy reviewed backend artifact to separately approved staging, verify readiness, auth, tenant boundaries, audit, quotas and rollback. No traffic cutover until owner sign-off.
5. On failed readiness, unauthorized access, reconciliation mismatch or agreed SLO breach, stop rollout and isolate candidate. Restore prior verified artifact/configuration only if schema compatible; otherwise restore separately verified backup to new target and reconcile. Never overwrite source. Require owner approval before traffic cutover. Previous-version and schema rollback not rehearsed; configuration-only rehearsal passed.

## Maintenance
Monitor readiness, pool pressure, timeout/error deltas, audit failures, storage growth and latency. Metrics token distinct from audit key, restrict scrape ingress. Alert policy is process-local fixture; external collector, durable state and delivery pending. Review dependency audits each release; rotate secrets and signing keys with prior verification key retention; reconcile archive checkpoint before any approved purge. Verify backup integrity and restore regularly under owner-agreed RPO/RTO. On incident isolate affected service, preserve evidence, revoke compromised credentials, reconcile allocations and audit, recover separately, record owner approval. No external notification automation enabled.

## Production blocker register (all OPEN)
| ID | Required evidence | Responsible |
|---|---|---|
| P01 | Rotate exposed credentials, revoke old values, secret/history review | Owner/security |
| P02 | TLS/proxy ingress, least privilege grants, index provisioning, secret injection | Owner/infrastructure |
| P03 | MFA/recovery implementation or explicit risk decision; verification delivery | Owner/security |
| P04 | Approved real ownership mapping, signed evidence, full backup and migration rollback | Owner/database |
| P05 | Retention-locked audit storage, independent checkpoints, coverage reconciliation and key rotation | Engineering/owner |
| P06 | Full independent offsite restore, agreed time-based RPO/RTO, external alerting and production load budgets | Operations/owner |
| P07 | Tenant-scoped live orchestration routes, RBAC/network policy, activation review | Engineering/owner |
| P08 | Vendor selection, actual signature protocols, durable receipts/outbox, billing reconciliation, verification UI and live contract checks | Engineering/owner |
| P09 | Approved external staging, previous-version/schema rollback, production-style TLS and grants rehearsal | Infrastructure/owner |
| P10 | Independent security review, documented residual risks and explicit release/cutover approval | Owner |

## Owner approval checklist
- [ ] Review exact candidate SHA and CI evidence.
- [ ] Resolve P01–P10 or formally document acceptable residual risk where appropriate; no waiver of essential safety controls.
- [ ] Approve separate staging access and infrastructure scope.
- [ ] Approve backup, migration, rollback and incident procedures.
- [ ] Approve each external integration separately.
- [ ] Sign dated release decision and authorized deployment scope.

No owner signature, deployment, production access or activation is implied. Final engineering documentation CI pending.
