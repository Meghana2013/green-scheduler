function auditAllocations(clusters,jobs){
 const report=[];const known=new Set(clusters.map(c=>String(c._id)));
 for(const j of jobs)if(["scheduled","running","dispatching","scheduling"].includes(j.status)&&(!known.has(String(j.assignedClusterId))||j.allocationVersion!==2))report.push({kind:"ambiguous-workload",id:String(j._id)});
 for(const c of clusters){
 const active=jobs.filter(j=>String(j.assignedClusterId)===String(c._id)&&["scheduled","running","dispatching"].includes(j.status)&&j.allocationVersion===2);
 if(active.some(j=>![j.cpu,j.memory].every(v=>Number.isFinite(v)&&v>0))){report.push({kind:"invalid-reservation",id:String(c._id)});continue;}
 const expected={cpuAllocated:active.reduce((s,j)=>s+j.cpu,0),memoryAllocated:active.reduce((s,j)=>s+j.memory,0),workloads:active.length};
 if(Object.keys(expected).some(k=>c[k]!==expected[k]))report.push({kind:"counter-mismatch",id:String(c._id),expected});
 }
 return report;
}
module.exports={auditAllocations};
