const test=require("node:test"),assert=require("node:assert/strict"),m=require("mongoose"),express=require("express"),{randomBytes}=require("node:crypto");
test("mutation routes recheck membership, rollback and tenant boundaries",{skip:process.env.RUN_TENANT_INTEGRATION!=="true"},async()=>{
await m.connect("mongodb://127.0.0.1:27018/caspian_test_"+randomBytes(8).toString("hex")+"?directConnection=true&replicaSet=rs0");
let server;const T=require("../services/tenant.cjs"),original=T.lockOperator;
try{
const O=require("../models/Organization.cjs"),M=require("../models/Membership.cjs"),C=require("../models/cluster.cjs"),W=require("../models/Workload.cjs"),B=require("../models/Subscription.cjs"),R=require("../models/CarbonReading.cjs"),Settings=require("../models/Settings.cjs");
await Promise.all([O,M,C,W,B,R,Settings].map(x=>x.init()));
const a=String((await O.create({name:"A"}))._id),b=String((await O.create({name:"B"}))._id),userId=String(new m.Types.ObjectId());
const member=await M.create({organization:a,user:userId,role:"admin"});
await B.create({tenantId:a,endsAt:new Date(Date.now()+86400000)});
const cluster=await C.create({tenantId:a,name:"original",status:"active",latitude:0,longitude:0,cpuCapacity:8,memoryCapacity:8,workloads:0});
const foreign=await C.create({tenantId:b,name:"foreign",status:"active"});
const job=await W.create({tenantId:a,name:"pending",cpu:1,memory:1,type:"flexible"});
const other=await W.create({tenantId:b,name:"foreign",cpu:1,memory:1});
const io={emit(){}},app=express();app.use(express.json());app.use((req,res,next)=>{req.tenantId=a;req.auth={userId,role:"admin"};next()});
app.use("/clusters",require("../routes/clusters.cjs")(io));app.use("/workloads",require("../routes/workloads.cjs")(io));
app.use("/scheduler",require("../routes/scheduler.cjs")(io,C,W,require("../services/scheduler.cjs")({WorkloadModel:W,io})));
app.use("/settings",require("../routes/settingsRoutes.cjs"));app.use("/subscriptions",require("../routes/subscriptions.cjs")());
process.env.ENABLE_CARBON_REFRESH="true";let lookups=0;
app.use("/carbon",require("../routes/carbon.cjs")(io,{lookup:async()=>{lookups++;return {intensity:100,observedAt:new Date(),estimated:false,latitude:0,longitude:0,zone:"fixture",source:"fixture"};}}));
server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));
const call=(path,method,body)=>fetch("http://127.0.0.1:"+server.address().port+path,{method,headers:{"content-type":"application/json"},body:JSON.stringify(body)});
const cases=[["/clusters/"+cluster._id,"PATCH",{name:"changed"},1],["/workloads/"+job._id+"/cancel","POST",{},1],["/scheduler/run","POST",{},2],["/settings","PUT",{carbonMode:"manual"},1],["/subscriptions/upgrade","POST",{plan:"enterprise"},1],["/carbon/refresh","POST",{},2]];
for(const [path,method,body,target] of cases){
for(const downgrade of [false,true]){
await M.updateOne({_id:member._id},{$set:{active:true,role:"admin"}});
let reached,release,count=0;const entered=new Promise(r=>reached=r),hold=new Promise(r=>release=r);
T.lockOperator=async(...args)=>{if(++count===target){reached();await hold;}return original(...args);};
const pending=call(path,method,body);
try{await Promise.race([entered,pending.then(r=>{throw Error("Mutation returned before barrier: "+path+" "+r.status)})]);
await m.connection.transaction(async session=>{await O.updateOne({_id:a},{$inc:{teamVersion:1}},{session});await M.updateOne({_id:member._id},{$set:downgrade?{role:"viewer"}:{active:false}},{session});});
}finally{release();T.lockOperator=original;}
assert.equal((await pending).status,403,path);
assert.equal((await C.findById(cluster._id)).name,"original");assert.equal((await W.findById(job._id)).status,"pending");assert.equal(await Settings.countDocuments({tenantId:a}),0);assert.equal((await B.findOne({tenantId:a})).requestedPlan??null,null);assert.equal(await R.countDocuments({tenantId:a}),0);
}}
assert.equal(lookups,2);
await M.updateOne({_id:member._id},{$set:{active:true,role:"admin"}});
assert.equal((await call("/clusters/"+foreign._id,"PATCH",{name:"intrusion"})).status,409);
assert.equal((await call("/workloads/"+other._id+"/cancel","POST",{})).status,404);
assert.equal((await C.findById(foreign._id)).name,"foreign");assert.equal((await W.findById(other._id)).status,"pending");
const version=(await O.findById(a)).teamVersion;
await assert.rejects(T.mutate({tenantId:a,auth:{userId}},async session=>{await C.updateOne({_id:cluster._id},{$set:{name:"rollback"}},{session});throw Error("forced rollback");}),/forced rollback/);
assert.equal((await C.findById(cluster._id)).name,"original");assert.equal((await O.findById(a)).teamVersion,version);
}finally{T.lockOperator=original;if(server)await new Promise(r=>server.close(r));await m.connection.dropDatabase();await m.disconnect();}
});
