const test=require("node:test"),assert=require("node:assert/strict"),m=require("mongoose"),{randomBytes}=require("node:crypto"),D=require("../services/distributed-auth.cjs"),A=require("../services/auth.cjs");
test("shared throttle, atomic login compare-and-set and global revocation",{skip:process.env.RUN_TENANT_INTEGRATION!=="true"},async()=>{
 await m.connect("mongodb://127.0.0.1:27018/caspian_auth_test_"+randomBytes(8).toString("hex")+"?directConnection=true&replicaSet=rs0");
 const U=require("../models/User.cjs"),S=require("../models/Session.cjs"),T=require("../models/AuthThrottle.cjs");
 try{await Promise.all([U,S,T].map(x=>x.init()));let now=1000;const opts={scope:"account",limit:5,key:()=> "fixture",clock:()=>now,secret:"synthetic-test-secret"};
 const a=D.throttle(T,opts),b=D.throttle(T,opts);
 const call=fn=>new Promise(resolve=>fn({}, {status(n){this.code=n;return this;},json(){resolve(this.code);},setHeader(){}},()=>resolve(200)));
 const results=await Promise.all(Array.from({length:12},(_,i)=>call(i%2?a:b)));assert.equal(results.filter(x=>x===200).length,5);assert.equal(results.filter(x=>x===429).length,7);
 now=61000;assert.equal(await call(a),200);const verification=D.throttle(T,{...opts,scope:"verification-user",key:req=>req.auth.userId});const invoke=id=>new Promise(resolve=>verification({auth:{userId:id}},{status(n){this.code=n;return this;},json(){resolve(this.code);},setHeader(){}},()=>resolve(200)));const v=await Promise.all(Array.from({length:10},()=>invoke("user-a")));assert.equal(v.filter(x=>x===200).length,5);assert.equal(v.filter(x=>x===429).length,5);assert.equal(await invoke("user-b"),200);assert.equal(await call(D.throttle({findOneAndUpdate:async()=>{throw Error("offline");}},opts)),503);
 const tx=fn=>m.connection.transaction(fn),issue=D.issuer(U,S,tx),u=await U.create({email:"fixture@example.test",passwordHash:"old"});
 const outcomes=await Promise.all([issue(u,"new1"),issue(u,"new2")]);assert.equal(outcomes.filter(Boolean).length,1);assert.equal(await S.countDocuments(),1);
 assert.equal(await issue(u,null),null);
 const current=await U.findById(u._id).select("+passwordHash");const second=await issue(current,null);assert.ok(second);
 const session=await S.findOne({digest:A.digest(second.token)});
 await D.revokeAll(U,S,tx)({auth:{userId:String(u._id),sessionId:session._id}});assert.equal(await S.countDocuments(),0);
 await U.updateOne({_id:u._id},{$set:{disabled:true}});assert.equal(await issue(current,null),null);
 const failed=D.issuer(U,{create:async()=>{throw Error("injected");}},tx);await U.updateOne({_id:u._id},{$set:{disabled:false}});await assert.rejects(failed(current,"rollback"),/injected/);assert.equal((await U.findById(u._id).select("+passwordHash")).passwordHash,current.passwordHash);
 }finally{await m.connection.dropDatabase();await m.disconnect();}
});
