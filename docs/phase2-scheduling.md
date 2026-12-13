# Phase 2 scheduling

Both submission and queue processing use engine/scheduler.cjs and pure placement.cjs. Active clusters need numeric cpuCapacity, memoryCapacity, cpuAllocated, memoryAllocated and carbonIntensity (gCO2e/kWh). Existing records are not migrated. Carbon values are supplied inputs, not independently verified live data. Critical priority applies to queued jobs. Deadline checking rejects expired jobs but does not predict completion time. Scheduled means reserved, not executed. Carbon savings remain null until energy and baseline are available.

Run `cd backend; npm test` in an isolated environment. No production credentials or deployment. Remaining gates: cluster validation, reservation release/cancellation, crash reconciliation or transactional allocation, integration and frontend build tests, live carbon provenance, execution lifecycle, credential rotation. Kubernetes remains disabled.
