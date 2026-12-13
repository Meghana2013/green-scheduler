const roles=Object.freeze(["member","viewer","analyst","operator","admin"]);
const grants=Object.freeze({member:[],viewer:["read"],analyst:["read","intelligence"],operator:["read","intelligence","operate"],admin:["read","intelligence","operate","settings","roles"]});
const rules=[["GET",/^\/(clusters|workloads|analytics|metrics|settings)\/?$/,"read"],["GET",/^\/carbon\/[^/]+\/history\/?$/,"read"],["GET",/^\/scheduler\/status\/?$/,"read"],["GET",/^\/logs\/[^/]+\/?$/,"read"],["POST",/^\/(clusters|workloads|scheduler\/run|carbon\/refresh)\/?$/,"operate"],["PATCH",/^\/clusters\/[^/]+\/?$/,"operate"],["POST",/^\/workloads\/[^/]+\/cancel\/?$/,"operate"],["POST",/^\/intelligence\/recommend\/?$/,"intelligence"],["PUT",/^\/settings\/?$/,"settings"],["PATCH",/^\/users\/[a-f0-9]{24}\/role\/?$/,"roles"]];
function can(role,permission){return roles.includes(role)&&grants[role].includes(permission);}
function permission(method,path){return rules.find(([m,p])=>m===method&&p.test(path))?.[2];}
function authorize(req,res,next){const p=permission(req.method,req.path);return p&&can(req.auth?.role,p)?next():res.status(403).json({error:"Permission denied"});}
function assignable(actor,target,current,next){return actor.role==="admin"&&actor.userId!==target&&roles.includes(current)&&current!=="admin"&&roles.includes(next)&&next!=="admin";}
module.exports={roles,can,permission,authorize,assignable};
