const {scheduleNewWorkload}=require("../engine/scheduler.cjs");
module.exports=function createScheduler({WorkloadModel,io}) {
  let busy=false;
  async function runSchedulerOnce(tenantId,authorize,audit,signal){
    require('./tenant.cjs').scope(tenantId);
    if(busy) return {ok:false,reason:"Scheduler busy"};
    busy=true;
    try {
      const jobs=await WorkloadModel.find({tenantId,status:"pending"}).sort({priority:-1,submittedAt:1,_id:1}).limit(100);
      let scheduled=0;
      for(const job of jobs){if(signal?.())break;if((await scheduleNewWorkload(io,job,tenantId,authorize,audit)).success)scheduled++;}
      return {ok:true,scheduled,examined:jobs.length};
    } finally {busy=false;}
  }
  let interval;
  function startAuto(){throw Error('Tenant-aware automatic scheduling not enabled');}
  function stopAuto(){clearInterval(interval);interval=null;}
  return {runSchedulerOnce,startAuto,stopAuto};
};
