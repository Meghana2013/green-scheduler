const test=require("node:test");const assert=require("node:assert/strict");
const {validateCluster}=require("../validation/cluster.cjs");const {summarize}=require("../engine/analytics.cjs");
test("valid cluster",()=>assert.deepEqual(validateCluster({name:"A",location:"B",cpuCapacity:8,memoryCapacity:16,carbonIntensity:0}),[]));
test("reject allocation tampering",()=>assert.ok(validateCluster({cpuAllocated:0},true).length));
test("reject invalid capacity",()=>assert.ok(validateCluster({cpuCapacity:-1},true).length));
test("unknown savings remain unknown",()=>assert.equal(summarize([{status:"pending",carbonSavedGrams:null}]).carbonSavedGrams,null));
test("signed measured savings",()=>assert.equal(summarize([{carbonSavedGrams:100},{carbonSavedGrams:-20}]).carbonSavedGrams,80));
