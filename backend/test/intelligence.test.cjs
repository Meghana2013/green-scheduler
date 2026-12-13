const test=require("node:test"),assert=require("node:assert/strict");const {forecast,features,classify,evaluate,recommend}=require("../engine/intelligence.cjs");const now=Date.parse("2026-01-01T12:00:00Z"),H=3600000;const rows=[3,2,1,0].map((h,i)=>({observedAt:new Date(now-h*H),intensity:100+i*10,estimated:false}));
test("future observations excluded",()=>assert.equal(features([...rows,{observedAt:new Date(now+H),intensity:999,estimated:false}],now).last,130));
test("forecast requires sufficient history",()=>assert.equal(forecast(rows.slice(0,2),now),null));
test("baseline forecasts",()=>{assert.equal(forecast(rows,now).intensity,115);assert.equal(forecast(rows,now,1,"persistence").intensity,130)});
test("chronological evaluation",()=>assert.equal(evaluate(rows,"persistence").mae,10));
test("classification is heuristic",()=>assert.equal(classify({cpu:2,memory:16,type:"critical"},now).resource,"memory-heavy"));
test("deadline rejects infeasible duration",()=>assert.equal(recommend({cpu:1,memory:1,deadline:new Date(now+H)},[],now,2).options.length,0));
test("urgent jobs cannot be deferred",()=>{const c={_id:"a",status:"active",cpuCapacity:8,memoryCapacity:8,cpuAllocated:0,memoryAllocated:0,latitude:0,longitude:0,carbonReading:{intensity:130,observedAt:new Date(now),estimated:false,latitude:0,longitude:0},history:rows};const r=recommend({cpu:1,memory:1,type:"critical"},[c],now,1);assert.equal(r.options.length,1);assert.equal(r.options[0].delayHours,0)});
