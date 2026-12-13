const {createHmac}=require("node:crypto"),A=require("./auth.cjs");
function throttle(Model,{scope,limit,windowMs=60000,key,clock=Date.now,secret=process.env.AUDIT_HMAC_KEY}){
 if(!secret)throw Error("Throttle secret required");
 return async(req,res,next)=>{try{
 const now=clock(),bucket=Math.floor(now/windowMs),end=(bucket+1)*windowMs;
 const id=createHmac("sha256",secret).update(JSON.stringify([scope,bucket,key(req)])).digest("hex");
 let row;try{row=await Model.findOneAndUpdate({_id:id},{$inc:{count:1},$setOnInsert:{expiresAt:new Date(end+windowMs)}},{upsert:true,new:true});}catch(e){if(e.code!==11000)throw e;row=await Model.findOneAndUpdate({_id:id},{$inc:{count:1}},{new:true});}
 if(!row)throw Error("Throttle unavailable");
 if(row.count>limit){res.setHeader("Retry-After",String(Math.ceil((end-now)/1000)));return res.status(429).json({error:"Try again later"});}
 next();
 }catch{return res.status(503).json({error:"Authentication unavailable"});}};
}
function issuer(User,Session,transaction){
 return async(u,upgraded,req)=>transaction(async session=>{
 const update={$inc:{authVersion:1},...(upgraded?{$set:{passwordHash:upgraded}}:{})};
 const current=await User.findOneAndUpdate({_id:u._id,passwordHash:u.passwordHash,disabled:false},update,{session,new:true});
 if(!current)return null;
 const token=A.token();await Session.create([{digest:A.digest(token),user:u._id,expiresAt:new Date(Date.now()+8*3600000)}],{session});if(req)await require("./audit.cjs").committed({...req,auditActor:String(u._id)},session,"auth.login");return {token,role:current.role};
 });
}
function revokeAll(User,Session,transaction){return async(req)=>transaction(async session=>{
 await require("./tenant.cjs").lockIdentity(req,session);
 await Session.deleteMany({user:req.auth.userId},{session});await require("./audit.cjs").committed(req,session,"auth.logout-all");
 });}
module.exports={throttle,issuer,revokeAll};
