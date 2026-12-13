import test from "node:test";import assert from "node:assert/strict";import {estimate,historyRows} from "../src/v2/carbonMath.mjs";
test("signed estimate",()=>assert.equal(estimate(250,4,100,200).savings,-100));
test("missing inputs rejected",()=>assert.equal(estimate(null,4,100,200),null));
test("history sorted without invented points",()=>assert.deepEqual(historyRows([{intensity:0,observedAt:"2026-01-02"},{intensity:20,observedAt:"2026-01-01"},{intensity:null}]).map(r=>r.intensity),[20,0]));
