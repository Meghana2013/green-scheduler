const test=require("node:test"),assert=require("node:assert/strict"),m=require("mongoose"),express=require("express"),{randomBytes}=require("node:crypto");
test("mutation routes recheck membership, rollback and tenant boundaries",{skip:process.env.RUN_TENANT_INTEGRATION!=="true"},async()=>{
await m.connect("mongodb://127.0.0.1:27018/caspian_test_"+randomBytes(8).toString("hex")+"?directConnection=true&replicaSet=rs0");
let server;const T=require("../services/tenant.cjs"),original=T.lockOperator;
try{
const O=require("../models/Organization.cjs"),M=require("../models/Membership.cjs"),C=require("../models/cluster.cjs"),W=require("../models/Workload.cjs"),B=require("../models/Subscription.cjs"),R=require("../models/CarbonReading.cjs"),Settings=require("../models/Settings.cjs");
await Promise.all([O,M,C,W,B,R,Settings].map(x=>x.init()));
const a=String((await O.create({name:"A"}))._id),b=String((await O.create({name:"B"}))._id),userId=String(new m.Types.ObjectId());
const U=require("../models/User.cjs"),S=require("../models/Session.cjs"),A=require("../services/auth.cjs");await Promise.all([U.init(),S.init()]);await U.create({_id:userId,email:"mutation@example.test",passwordHash:"fixture"});const raw=A.token();let authSession=await S.create({user:userId,digest:A.digest(raw),expiresAt:new Date(Date.now()+600000)});
const member=await M.create({organization:a,user:userId,role:"admin"});
await B.create({tenantId:a,endsAt:new Date(Date.now()+86400000)});
const cluster=await C.create({tenantId:a,name:"original",status:"active",latitude:0,longitude:0,cpuCapacity:8,memoryCapacity:8,workloads:0});
const foreign=await C.create({tenantId:b,name:"foreign",status:"active"});
const job=await W.create({tenantId:a,name:"pending",cpu:1,memory:1,type:"flexible"});
const other=await W.create({tenantId:b,name:"foreign",cpu:1,memory:1});
const io={emit(){}},app=express();app.use(express.json());app.use(A.requireSession(S));app.use(T.resolve(M,O));app.use((req,res,next)=>req.path.startsWith("/subscriptions")?next():T.tenantAuthorize(req,res,next));
app.use("/clusters",require("../routes/clusters.cjs")(io));app.use("/workloads",require("../routes/workloads.cjs")(io));
app.use("/scheduler",require("../routes/scheduler.cjs")(io,C,W,require("../services/scheduler.cjs")({WorkloadModel:W,io})));
app.use("/settings",require("../routes/settingsRoutes.cjs"));app.use("/subscriptions",require("../routes/subscriptions.cjs")());
process.env.ENABLE_CARBON_REFRESH="true";let lookups=0;
app.use("/carbon",require("../routes/carbon.cjs")(io,{lookup:async()=>{lookups++;return {intensity:100,observedAt:new Date(),estimated:false,latitude:0,longitude:0,zone:"fixture",source:"fixture"};}}));
server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));
const call=(path,method,body)=>fetch("http://127.0.0.1:"+server.address().port+path,{method,headers:{"content-type":"application/json",authorization:"Bearer "+raw,"x-organization-id":a},body:JSON.stringify(body)});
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
for(const [path,method,body,target] of cases){
for(const kind of ["session","disabled","subscription"]){
if(kind==="subscription"&&(path.endsWith("/cancel")||path.startsWith("/subscriptions")))continue;
await M.updateOne({_id:member._id},{$set:{active:true,role:"admin"}});
await U.updateOne({_id:userId},{$set:{disabled:false}});
await B.updateOne({tenantId:a},{$set:{endsAt:new Date(Date.now()+86400000)}});
await S.deleteMany({user:userId});authSession=await S.create({user:userId,digest:A.digest(raw),expiresAt:new Date(Date.now()+600000)});
let reached,release,count=0;const entered=new Promise(r=>reached=r),hold=new Promise(r=>release=r);
T.lockOperator=async(...args)=>{if(++count===target){reached();await hold;}return original(...args);};
const pending=call(path,method,body);
try{await Promise.race([entered,pending.then(r=>{throw Error("Early response "+path+" "+r.status)})]);if(kind==="session")await S.deleteOne({_id:authSession._id});else if(kind==="disabled")await U.updateOne({_id:userId},{$set:{disabled:true}});else await B.updateOne({tenantId:a},{$set:{endsAt:new Date(0)}});}finally{release();T.lockOperator=original;}
assert.equal((await pending).status,kind==="subscription"?403:401,path+" "+kind);
assert.equal((await C.findById(cluster._id)).name,"original");assert.equal((await W.findById(job._id)).status,"pending");assert.equal(await Settings.countDocuments({tenantId:a}),0);assert.equal((await B.findOne({tenantId:a})).requestedPlan??null,null);assert.equal(await R.countDocuments({tenantId:a}),0);
}}
await U.updateOne({_id:userId},{$set:{disabled:false}});await B.updateOne({tenantId:a},{$set:{endsAt:new Date(Date.now()+86400000)}});await S.deleteMany({user:userId});authSession=await S.create({user:userId,digest:A.digest(raw),expiresAt:new Date(Date.now()+600000)});

await M.updateOne({_id:member._id},{$set:{active:true,role:"admin"}});
assert.equal((await call("/clusters/"+foreign._id,"PATCH",{name:"intrusion"})).status,409);
assert.equal((await call("/workloads/"+other._id+"/cancel","POST",{})).status,404);
assert.equal((await C.findById(foreign._id)).name,"foreign");assert.equal((await W.findById(other._id)).status,"pending");
// Inject a failure after a real transactional resource write, not before it.
const snapshot=async()=>JSON.stringify(await Promise.all([C,W,Settings,B,R].map(model=>model.find({tenantId:a}).sort({_id:1}).lean())));
const faults=[[C,"findOneAndUpdate",0],[W.prototype,"save",1],[W.prototype,"save",2],[Settings,"findOneAndUpdate",3],[B,"findOneAndUpdate",4],[C,"updateOne",5]];
for(const [owner,key,index] of faults){
const [path,method,body]=cases[index],before=await snapshot(),originalWrite=owner[key];let injected=0;
owner[key]=async function(...args){const result=await originalWrite.apply(this,args);if(index===4&&!args[1]?.$set?.requestedPlan)return result;injected++;throw Error("Injected post-write rollback");};
let response;try{response=await call(path,method,body);}finally{owner[key]=originalWrite;}
assert.equal(injected,1,path+" write reached");
if(index===5){assert.equal(response.status,200);assert.ok((await response.json()).results.every(x=>!x.ok));}else assert.ok(response.status>=500,path+" failure status "+response.status);
// Scheduler/carbon initial authorization commits independently, including subscription version.
const after=await snapshot();if(index===2||index===5){const normalize=x=>{const rows=JSON.parse(x);for(const sub of rows[3]){delete sub.version;delete sub.updatedAt;}return rows;};assert.deepEqual(normalize(after),normalize(before),path);}else assert.equal(after,before,path);
}
const version=(await O.findById(a)).teamVersion;
await assert.rejects(T.mutate({tenantId:a,auth:{userId,sessionId:authSession._id}},async session=>{await C.updateOne({_id:cluster._id},{$set:{name:"rollback"}},{session});throw Error("forced rollback");}),/forced rollback/);
assert.equal((await C.findById(cluster._id)).name,"original");assert.equal((await O.findById(a)).teamVersion,version);
}finally{T.lockOperator=original;if(server)await new Promise(r=>server.close(r));await m.connection.dropDatabase();await m.disconnect();}
});
