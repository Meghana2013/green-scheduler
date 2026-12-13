const test = require("node:test");
const assert = require("node:assert/strict");
const { databaseUrl, connectDatabase } = require("../config/database.cjs");
const { validateWorkload } = require("../validation/workload.cjs");
test("database configuration fails closed", () => {
  assert.throws(() => databaseUrl({}));
  assert.throws(() => databaseUrl({MONGO_URL:"https://invalid"}));
});
test("database connection uses injected client only", async () => {
  const url = "mongodb://127.0.0.1:27017/caspian_dev";
  await connectDatabase({connect: async (actual, options) => {
    assert.equal(actual, url);
    assert.equal(options.serverSelectionTimeoutMS, 10000);
  }}, {MONGO_URL:url});
});
test("valid workload accepted", () => assert.deepEqual(validateWorkload({name:"demo",type:"flexible",cpu:4,memory:8}), []));
test("invalid workload rejected", () => {
  assert.equal(validateWorkload(null).length, 1);
  assert.ok(validateWorkload({name:"",type:"unknown",cpu:-1,memory:"8",deadline:"invalid"}).length >= 5);
});

test("monitored connection registers before connect and preserves model options",async()=>{const order=[];class Client{constructor(url,options){assert.equal(options.maxPoolSize,20);}async connect(){order.push("connect");}async close(){order.push("close");}}const fake={mongo:{MongoClient:Client},connection:{config:{},setClient(){order.push("attach");}}};await connectDatabase(fake,{MONGO_URL:"mongodb://127.0.0.1/test",NODE_ENV:"production"},()=>order.push("monitor"));assert.deepEqual(order,["monitor","connect","attach"]);assert.equal(fake.connection.config.autoIndex,false);assert.equal(fake.connection.config.autoCreate,false);});
