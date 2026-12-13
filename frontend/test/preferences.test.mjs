import test from "node:test";import assert from "node:assert/strict";import {normalizePreferences,statusRows} from "../src/v2/preferences.mjs";
test("invalid preferences default safely",()=>assert.deepEqual(normalizePreferences({theme:"other",refresh:1}),{theme:"light",refresh:60}));
test("valid preferences retained",()=>assert.deepEqual(normalizePreferences({theme:"dark",refresh:120}),{theme:"dark",refresh:120}));
test("missing analytics yields no invented values",()=>assert.deepEqual(statusRows(null),[]));
test("status rows retain real counts only",()=>assert.deepEqual(statusRows({statusCounts:{pending:2,scheduled:1,bad:-1}}),[{name:"pending",count:2},{name:"scheduled",count:1}]));
