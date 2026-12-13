const {scope}=require("../services/tenant.cjs");
const mongoose=require("mongoose");
const Cluster=require("../models/cluster.cjs");
const Workload=require("../models/Workload.cjs");
const {fresh}=require("../services/carbon.cjs");
const {rankClusters}=require("./placement.cjs");
async function scheduleNewWorkload(io,workload,tenantId,authorize,audit){
 scope(tenantId);
 let result;
 await mongoose.connection.transaction(async session=>{
 if(authorize)await authorize(session);
 result={success:false,reason:"Workload not pending"};
 const job=await Workload.findOne(scope(tenantId,{_id:workload._id,status:"pending"})).session(session);
 if(!job)return;
 const clusters=await Cluster.find(scope(tenantId)).session(session).lean();
 const candidates=rankClusters(job,clusters.filter(c=>fresh(c.carbonReading)&&c.latitude===c.carbonReading.latitude&&c.longitude===c.carbonReading.longitude).map(c=>({...c,carbonIntensity:c.carbonReading.intensity})));
 const c=candidates[0];
 if(!c){const expired=job.deadline&&job.deadline.getTime()<=Date.now();job.status=expired?"expired":"pending";job.schedulingReason=expired?"Deadline elapsed":"No eligible cluster";await job.save({session});result.reason=job.schedulingReason;if(audit)await audit(session);return;}
 const reserved=await Cluster.findOneAndUpdate({tenantId,_id:c._id,cpuAllocated:c.cpuAllocated,memoryAllocated:c.memoryAllocated,status:"active"},{$inc:{cpuAllocated:job.cpu,memoryAllocated:job.memory,workloads:1}},{new:true,session});
 if(!reserved)throw new Error("Reservation conflict");
 Object.assign(job,{status:"scheduled",cluster:reserved.name,assignedClusterId:String(reserved._id),carbonIntensity:c.carbonIntensity,carbonSavedGrams:null,scheduledAt:new Date(),schedulingReason:"Lowest fresh provider carbon intensity among eligible clusters",allocationVersion:2,carbonSaved:undefined});
 await job.save({session});result={success:true,cluster:reserved};if(audit)await audit(session);
 });
 io.emit("workload:update",await Workload.findOne(scope(tenantId,{_id:workload._id})).lean());io.emit("clusters:update",await Cluster.find(scope(tenantId)).lean());return result;
}
async function cancelWorkload(io,id,tenantId,authorize,audit){
 scope(tenantId);
 let result;
 await mongoose.connection.transaction(async session=>{
 if(authorize)await authorize(session);
 result=null;
 const job=await Workload.findOne(scope(tenantId,{_id:id})).session(session);
 if(!job)return;
 if(job.status==="cancelled"){result=job;return;}
 if(!["pending","scheduled"].includes(job.status))throw Object.assign(new Error("Cannot cancel this state"),{status:409});
 if(job.status==="scheduled"){
 if(job.allocationVersion!==2||![job.cpu,job.memory].every(v=>Number.isFinite(v)&&v>0))throw Object.assign(new Error("Legacy reservation requires reconciliation"),{status:409});
 const released=await Cluster.updateOne({tenantId,_id:job.assignedClusterId,cpuAllocated:{$gte:job.cpu},memoryAllocated:{$gte:job.memory},workloads:{$gte:1}},{$inc:{cpuAllocated:-job.cpu,memoryAllocated:-job.memory,workloads:-1}},{session});
 if(released.modifiedCount!==1)throw Object.assign(new Error("Allocation mismatch"),{status:409});
 }
 job.status="cancelled";job.cancelledAt=new Date();await job.save({session});result=job;if(audit)await audit(session);
 });
 if(result){io.emit("workload:update",result);io.emit("clusters:update",await Cluster.find(scope(tenantId)).lean());}return result;
}
module.exports={scheduleNewWorkload,cancelWorkload};
