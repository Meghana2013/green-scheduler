const test=require("node:test"),assert=require("node:assert/strict"),m=require("mongoose"),{randomBytes}=require("node:crypto");
test("transactional audit rollback, concurrency and key rotation",{skip:process.env.RUN_TENANT_INTEGRATION!=="true"},async()=>{
 await m.connect("mongodb://127.0.0.1:27018/caspian_audit_test_"+randomBytes(8).toString("hex")+"?directConnection=true&replicaSet=rs0");
 const A=require("../services/audit.cjs"),E=require("../models/AuditEvent.cjs"),C=require("../models/cluster.cjs");
 try{process.env.AUDIT_HMAC_KEY=randomBytes(32).toString("hex");const old=process.env.AUDIT_HMAC_KEY;await Promise.all([E.init(),C.init()]);const id=String(new m.Types.ObjectId()),req={durableAudit:true,tenantId:id,auth:{userId:id}};
 const write=()=>m.connection.transaction(async session=>{await C.create([{tenantId:id,name:"fixture"}],{session});await A.committed(req,session,"cluster.create");});
 await Promise.all(Array.from({length:5},write));assert.equal(await C.countDocuments(),5);assert.equal(await E.countDocuments(),5);
 const original=E.create;E.create=async()=>{throw Error("audit unavailable");};try{await assert.rejects(write(),/audit unavailable/);}finally{E.create=original;}assert.equal(await C.countDocuments(),5);assert.equal(await E.countDocuments(),5);
 await assert.rejects(m.connection.transaction(async session=>{await A.committed(req,session,"cluster.create");throw Error("abort");}),/abort/);assert.equal(await E.countDocuments(),5);
 const rows=await E.find().lean();assert.ok(rows.every(A.verifyStored));process.env.AUDIT_KEY_ID="v2";process.env.AUDIT_PREVIOUS_KEYS=JSON.stringify({v1:old});process.env.AUDIT_HMAC_KEY=randomBytes(32).toString("hex");await write();assert.ok((await E.find().lean()).every(A.verifyStored));assert.equal(A.verifyStored({...rows[0],keyId:"v2"}),false);assert.equal(A.verifyStored({...rows[0],status:403}),false);delete process.env.AUDIT_PREVIOUS_KEYS;assert.equal(A.verifyStored(rows[0]),false);
 }finally{await m.connection.dropDatabase();await m.disconnect();}
});
