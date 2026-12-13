const test=require("node:test"),assert=require("node:assert/strict");
const {auditAllocations}=require("../engine/reconciliation.cjs");
const c={_id:"a",cpuAllocated:2,memoryAllocated:4,workloads:1};
const j={_id:"j",assignedClusterId:"a",status:"scheduled",allocationVersion:2,cpu:2,memory:4};
test("consistent allocation",()=>assert.deepEqual(auditAllocations([c],[j]),[]));
test("counter mismatch",()=>assert.equal(auditAllocations([{...c,cpuAllocated:3}],[j])[0].kind,"counter-mismatch"));
test("legacy allocation flagged",()=>assert.ok(auditAllocations([c],[{...j,allocationVersion:1}]).some(x=>x.kind==="ambiguous-workload")));
