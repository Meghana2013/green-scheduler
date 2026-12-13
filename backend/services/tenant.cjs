const {authorize}=require("./rbac.cjs");
const validId=id=>typeof id==="string"&&/^[a-f0-9]{24}$/.test(id);
function scope(id,filter={}){if(!validId(id))throw Error("Tenant required");return {...filter,tenantId:id};}
function resolve(Membership,Organization){return async(req,res,next)=>{try{const id=req.get("x-organization-id");if(!validId(id))return res.status(403).json({error:"Workspace required"});const membership=await Membership.findOne({organization:id,user:req.auth.userId,active:true});const org=membership&&await Organization.findOne({_id:id,active:true});if(!org)return res.status(403).json({error:"Workspace denied"});req.tenantId=id;req.auth={...req.auth,role:membership.role};next();}catch{res.status(503).json({error:"Workspace unavailable"});}};}
function tenantAuthorize(req,res,next){if(!/^(?:\/(?:clusters|workloads|analytics|scheduler|carbon|intelligence|settings)(?:\/|$))/.test(req.path))return res.status(403).json({error:"Feature unavailable in tenant mode"});return authorize(req,res,next);}
module.exports={validId,scope,resolve,tenantAuthorize};
