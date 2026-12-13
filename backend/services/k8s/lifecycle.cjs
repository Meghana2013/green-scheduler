function createLifecycle({connection,Workload,Cluster,orchestrator}){
 async function dispatch(id){const job=await Workload.findOneAndUpdate({_id:id,status:"scheduled",allocationVersion:2},{$set:{status:"dispatching"}},{new:true});if(!job)return null;return recover(job);}
 async function recover(job){if(job.status!=="dispatching")throw Error("Not dispatching");const obj=await orchestrator.submit(job);await Workload.updateOne({_id:job._id,status:"dispatching"},{$set:{status:"running",k8sUid:obj.metadata.uid}});return obj;}
 async function monitor(job){if(job.status!=="running"||!job.k8sUid)return null;const obj=await orchestrator.inspect(job),end=orchestrator.terminal(obj);if(!end)return null;await connection.transaction(async session=>{const current=await Workload.findOne({_id:job._id,status:"running",k8sUid:job.k8sUid,allocationVersion:2}).session(session);if(!current)return;const released=await Cluster.updateOne({_id:current.assignedClusterId,cpuAllocated:{$gte:current.cpu},memoryAllocated:{$gte:current.memory},workloads:{$gte:1}},{$inc:{cpuAllocated:-current.cpu,memoryAllocated:-current.memory,workloads:-1}},{session});if(released.modifiedCount!==1)throw Error("Allocation mismatch");Object.assign(current,end,{allocationReleasedAt:new Date()});await current.save({session});});return end;}
 return {dispatch,recover,monitor};
}
module.exports={createLifecycle};
