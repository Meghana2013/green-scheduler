const test=require("node:test"),assert=require("node:assert/strict");
test("transactional scheduling and repeated cancellation",{skip:process.env.RUN_LOCAL_INTEGRATION!=="true"},async()=>{
 const mongoose=require("mongoose");
 const url="mongodb://127.0.0.1:27017/caspian_integration_"+require("node:crypto").randomUUID()+"?replicaSet=rs0";
 await mongoose.connect(url);
 try{
 const C=require("../models/cluster.cjs"),W=require("../models/Workload.cjs");
 await C.createCollection();await W.createCollection();
 const {scheduleNewWorkload,cancelWorkload}=require("../engine/scheduler.cjs");
 const io={emit(){}};
 const c=await C.create({name:"test",status:"active",cpuCapacity:4,memoryCapacity:8,cpuAllocated:0,memoryAllocated:0,workloads:0,carbonIntensity:100,latitude:0,longitude:0,carbonReading:{intensity:100,observedAt:new Date(),estimated:false,latitude:0,longitude:0,zone:'TEST',source:'fixture'}});
 const w=await W.create({name:"test",type:"flexible",cpu:4,memory:8,status:"pending"});
 assert.equal((await scheduleNewWorkload(io,w)).success,true);
 assert.equal((await C.findById(c._id)).cpuAllocated,4);
 await cancelWorkload(io,w._id);await cancelWorkload(io,w._id);
 assert.equal((await C.findById(c._id)).cpuAllocated,0);
 assert.equal((await W.findById(w._id)).status,"cancelled");
 }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
