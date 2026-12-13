const {randomBytes,scrypt,timingSafeEqual,createHash}=require("node:crypto");
const {promisify}=require("node:util");
const derive=promisify(scrypt);
const validPassword=p=>typeof p==="string"&&p.length>=12&&Buffer.byteLength(p)<=128;
const normalizeEmail=e=>typeof e==="string"?e.trim().toLowerCase():"";
const validEmail=e=>e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
async function hashPassword(p){if(!validPassword(p))throw Error("Invalid password");const salt=randomBytes(16).toString("hex");const key=await derive(p,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});return salt+":"+key.toString("hex");}
async function verifyPassword(p,h){if(!validPassword(p)||typeof h!=="string"||!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(h))return false;const [salt,key]=h.split(":");return timingSafeEqual(Buffer.from(key,"hex"),await derive(p,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}));}
const token=()=>randomBytes(32).toString("hex");
const digest=t=>createHash("sha256").update(t).digest("hex");
const bearer=req=>/^Bearer ([a-f0-9]{64})$/.exec(req.get("authorization")||"")?.[1];
function requireSession(Session){return async(req,res,next)=>{try{const t=bearer(req);if(!t)return res.status(401).json({error:"Authentication required"});const s=await Session.findOne({digest:digest(t),expiresAt:{$gt:new Date()}}).populate("user");if(!s?.user||s.user.disabled)return res.status(401).json({error:"Authentication required"});req.auth={userId:String(s.user._id),role:s.user.role,sessionId:s._id};next();}catch{res.status(503).json({error:"Authentication unavailable"});}};}
function requireOperator(req,res,next){return req.auth?.role==="operator"?next():res.status(403).json({error:"Shared workspace access not granted"});}
module.exports={validPassword,normalizeEmail,validEmail,hashPassword,verifyPassword,token,digest,bearer,requireSession,requireOperator};
