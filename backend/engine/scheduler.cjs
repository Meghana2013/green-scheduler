const Cluster = require("../models/cluster.cjs");
const Workload = require("../models/Workload.cjs");
const {rankClusters} = require("./placement.cjs");
async function scheduleNewWorkload(io, workload) {
  const claimed = await Workload.findOneAndUpdate({_id:workload._id,status:"pending"},{$set:{status:"scheduling"}},{new:true});
  if (!claimed) return {success:false,reason:"Workload already claimed"};
  let reserved = null;
  try {
    const candidates = rankClusters(claimed, await Cluster.find().lean());
    for (const c of candidates) {
      reserved = await Cluster.findOneAndUpdate({_id:c._id,status:"active",cpuAllocated:c.cpuAllocated,memoryAllocated:c.memoryAllocated,cpuCapacity:c.cpuCapacity,memoryCapacity:c.memoryCapacity,carbonIntensity:c.carbonIntensity},{$inc:{cpuAllocated:claimed.cpu,memoryAllocated:claimed.memory,workloads:1}},{new:true});
      if (reserved) break;
    }
    if (!reserved) {
      const expired = claimed.deadline && claimed.deadline.getTime() <= Date.now();
      await Workload.updateOne({_id:claimed._id},{$set:{status:expired?"expired":"pending",schedulingReason:expired?"Deadline elapsed":"No eligible cluster with verified capacity and carbon data"}});
      return {success:false,reason:expired?"Deadline elapsed":"No eligible cluster"};
    }
    await Workload.updateOne({_id:claimed._id},{$set:{status:"scheduled",cluster:reserved.name,assignedClusterId:String(reserved._id),carbonIntensity:reserved.carbonIntensity,carbonSavedGrams:null,scheduledAt:new Date(),schedulingReason:"Lowest carbon among eligible clusters"},$unset:{carbonSaved:1}});
  } catch (err) {
    if (reserved) await Cluster.updateOne({_id:reserved._id},{$inc:{cpuAllocated:-claimed.cpu,memoryAllocated:-claimed.memory,workloads:-1}});
    await Workload.updateOne({_id:claimed._id,status:"scheduling"},{$set:{status:"pending",schedulingReason:"Scheduling error"}});
    throw err;
  }
  io.emit("workload:update",await Workload.findById(claimed._id).lean());
  io.emit("clusters:update",await Cluster.find().lean());
  return {success:true,cluster:reserved};
}
module.exports={scheduleNewWorkload};
