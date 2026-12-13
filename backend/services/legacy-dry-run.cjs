const {createHash}=require("node:crypto");
const kinds=["clusters","workloads","settings","carbonreadings"];
const id=x=>typeof x==="string"&&/^[a-f0-9]{24}$/.test(x);
const positive=x=>Number.isFinite(x)&&x>0;
const compare=(a,b)=>a<b?-1:a>b?1:0;
function plan(input,mapping){
 if(!input||!Array.isArray(input.organizations)||!mapping||typeof mapping!=="object"||Array.isArray(mapping))throw Error("Explicit mapping and snapshot required");
 const orgs=new Set(input.organizations.filter(o=>o.active===true&&id(o._id)).map(o=>o._id));
 const issues=[],changes=[],allocations=[],rows={},used=new Set();
 const issue=(collection,record,code)=>issues.push({collection,record,code});
 for(const kind of kinds){
  if(!Array.isArray(input[kind]))throw Error("Missing collection "+kind);
  rows[kind]=new Map();
  for(const row of input[kind]){
   if(!row||!id(row._id))throw Error("Invalid record ID in "+kind);
   if(rows[kind].has(row._id))throw Error("Duplicate record ID in "+kind);
   const key=kind+":"+row._id, mapped=Object.hasOwn(mapping,key),owner=row.tenantId;
   if(mapped)used.add(key);
   let tenant=owner;
   if(owner===undefined||owner===null){tenant=mapped?mapping[key]:null;if(!orgs.has(tenant)){issue(kind,row._id,"ownership-unresolved");tenant=null;}else changes.push({collection:kind,record:row._id,tenantId:tenant});}
   else if(!id(owner)||!orgs.has(owner)){issue(kind,row._id,"invalid-existing-owner");tenant=null;}
   else if(mapped&&mapping[key]!==owner)issue(kind,row._id,"ownership-conflict");
   rows[kind].set(row._id,{...row,tenantId:tenant});
  }
 }
 for(const key of Object.keys(mapping))if(!used.has(key))issue("mapping",key,"unused-mapping");
 const totals=new Map(),settings=new Map(),keys=new Map(),readings=new Set();
 for(const c of rows.clusters.values()){totals.set(c._id,{cpu:0,memory:0,workloads:0});if(!positive(c.cpuCapacity)||!positive(c.memoryCapacity))issue("clusters",c._id,"invalid-capacity");}
 for(const w of rows.workloads.values()){
  if(w.tenantId&&typeof w.idempotencyKey==="string"){const key=JSON.stringify([w.tenantId,w.idempotencyKey]);if(keys.has(key)){issue("workloads",w._id,"duplicate-idempotency-key");issue("workloads",keys.get(key),"duplicate-idempotency-key");}else keys.set(key,w._id);}
  if(!["pending","scheduled","running","completed","cancelled","expired","failed"].includes(w.status))issue("workloads",w._id,"unknown-status");
  if(!positive(w.cpu)||!positive(w.memory))issue("workloads",w._id,"invalid-demand");
  const c=rows.clusters.get(w.assignedClusterId);
  if(w.assignedClusterId&&(!c||!w.tenantId||c.tenantId!==w.tenantId))issue("workloads",w._id,"orphan-or-cross-tenant-cluster");
  if(!["scheduled","running"].includes(w.status))continue;
  if(!c||!w.tenantId||c.tenantId!==w.tenantId||w.allocationVersion!==2||w.allocationReleasedAt||!positive(w.cpu)||!positive(w.memory)){issue("workloads",w._id,"unreconciled-reservation");continue;}
  const t=totals.get(c._id);t.cpu+=w.cpu;t.memory+=w.memory;t.workloads++;
 }
 for(const c of rows.clusters.values()){
  const expected=totals.get(c._id),actual={cpu:c.cpuAllocated??null,memory:c.memoryAllocated??null,workloads:c.workloads??null};
  if(expected.cpu>c.cpuCapacity||expected.memory>c.memoryCapacity)issue("clusters",c._id,"over-capacity");
  if(Object.keys(expected).some(k=>expected[k]!==actual[k])){issue("clusters",c._id,"allocation-mismatch");allocations.push({record:c._id,actual,expected});}
 }
 for(const s of rows.settings.values()){if(!s.tenantId)continue;if(settings.has(s.tenantId)){issue("settings",s._id,"duplicate-tenant-settings");issue("settings",settings.get(s.tenantId),"duplicate-tenant-settings");}else settings.set(s.tenantId,s._id);}
 for(const r of rows.carbonreadings.values()){const c=rows.clusters.get(r.clusterId);if(!c||!r.tenantId||c.tenantId!==r.tenantId)issue("carbonreadings",r._id,"orphan-or-cross-tenant-cluster");const key=JSON.stringify([r.clusterId,r.observedAt,r.latitude,r.longitude]);if(readings.has(key))issue("carbonreadings",r._id,"duplicate-reading");readings.add(key);}
 const sort=a=>a.sort((x,y)=>compare(JSON.stringify(x),JSON.stringify(y)));
 const report={version:1,mode:"read-only",counts:Object.fromEntries(kinds.map(k=>[k,rows[k].size])),changes:sort(changes),issues:sort(issues),allocations:sort(allocations),ready:issues.length===0};
 return {...report,digest:createHash("sha256").update(JSON.stringify(report)).digest("hex")};
}
module.exports={plan};
