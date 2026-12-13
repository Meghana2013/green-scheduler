const test=require("node:test"),assert=require("node:assert/strict"),m=require("mongoose"),{randomBytes}=require("node:crypto"),{snapshot,collections}=require("../services/legacy-snapshot.cjs"),{plan}=require("../services/legacy-dry-run.cjs");
test("isolated BSON snapshot, backup copy, transactional rollback and restore rehearsal",{skip:process.env.RUN_TENANT_INTEGRATION!=="true"},async()=>{
 const name="caspian_migration_test_"+randomBytes(8).toString("hex");
 await m.connect("mongodb://127.0.0.1:27018/"+name+"?directConnection=true&replicaSet=rs0");
 const db=m.connection.db,backup=m.connection.getClient().db("caspian_migration_test_"+randomBytes(8).toString("hex"));
 const oid=()=>new m.Types.ObjectId(),o=oid(),c=oid(),w=oid(),r=oid(),date=new Date("2025-01-01T00:00:00Z");
 try{
 for(const n of collections){await db.createCollection(n);await backup.createCollection(n);}
 await db.collection("organizations").insertOne({_id:o,active:true,name:"Synthetic"});
 await db.collection("clusters").insertOne({_id:c,cpuCapacity:8,memoryCapacity:8,cpuAllocated:2,memoryAllocated:3,workloads:1});
 await db.collection("workloads").insertOne({_id:w,status:"scheduled",assignedClusterId:String(c),allocationVersion:2,cpu:2,memory:3});
 await db.collection("carbonreadings").insertOne({_id:r,clusterId:String(c),observedAt:date,latitude:0,longitude:0,intensity:100});
 const read=target=>m.connection.transaction(session=>snapshot(target,session),{readConcern:{level:"snapshot"}});
 const before=await read(db),mapping=Object.fromEntries([["clusters",c],["workloads",w],["carbonreadings",r]].map(([n,i])=>[n+":"+i,String(o)]));
 assert.equal(before.carbonreadings[0].observedAt,date.toISOString());
 const report=plan(before,mapping);assert.equal(report.ready,true);assert.equal(report.changes.length,3);assert.deepEqual(await read(db),before);
 // BSON-preserving backup copy of the five synthetic collections only.
 for(const n of collections){const rows=await db.collection(n).find().toArray();if(rows.length)await backup.collection(n).insertMany(rows);}
 assert.deepEqual(await read(backup),before);
 const apply=async session=>{for(const change of report.changes){const result=await db.collection(change.collection).updateOne({_id:new m.Types.ObjectId(change.record),tenantId:null},{$set:{tenantId:new m.Types.ObjectId(change.tenantId)}},{session});assert.equal(result.modifiedCount,1);}};
 await assert.rejects(m.connection.transaction(async session=>{await apply(session);throw Error("forced rollback");}),/forced rollback/);
 assert.deepEqual(await read(db),before);
 await m.connection.transaction(apply);const after=await read(db);assert.equal(plan(after,mapping).ready,true);assert.equal(plan(after,mapping).changes.length,0);
 await m.connection.transaction(async session=>{for(const n of collections){const rows=await backup.collection(n).find({},{session}).toArray();await db.collection(n).deleteMany({},{session});if(rows.length)await db.collection(n).insertMany(rows,{session});}});
 assert.deepEqual(await read(db),before);assert.deepEqual(await read(backup),before);
 await assert.rejects(snapshot(db,null),/transaction required/);
 }finally{await backup.dropDatabase();await db.dropDatabase();await m.disconnect();}
});
