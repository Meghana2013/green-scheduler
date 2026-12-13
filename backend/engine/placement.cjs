function rankClusters(job, clusters, now = Date.now()) {
  if (![job.cpu,job.memory].every(v=>Number.isFinite(v)&&v>0)) return [];
  if (job.deadline && (!Number.isFinite(Date.parse(job.deadline)) || Date.parse(job.deadline) <= now)) return [];
  return clusters.filter(c => c.status === "active" && (!job.targetCluster || String(c._id) === String(job.targetCluster)) &&
    [c.cpuCapacity,c.memoryCapacity,c.cpuAllocated,c.memoryAllocated,c.carbonIntensity].every(Number.isFinite) &&
    c.carbonIntensity >= 0 && c.cpuAllocated >= 0 && c.memoryAllocated >= 0 &&
    c.cpuCapacity - c.cpuAllocated >= job.cpu && c.memoryCapacity - c.memoryAllocated >= job.memory)
    .map(c => ({...c, score: c.carbonIntensity, utilization: (c.cpuAllocated+job.cpu)/c.cpuCapacity + (c.memoryAllocated+job.memory)/c.memoryCapacity}))
    .sort((a,b)=>a.score-b.score || a.utilization-b.utilization || String(a._id).localeCompare(String(b._id)));
}
function estimateSavings(energyKwh, baselineIntensity, selectedIntensity) {
  if (![energyKwh,baselineIntensity,selectedIntensity].every(v=>Number.isFinite(v)&&v>=0)) return null;
  const result=energyKwh*(baselineIntensity-selectedIntensity);return Number.isFinite(result)?result:null;
}
module.exports={rankClusters,estimateSavings};
