const {scheduleNewWorkload}=require("../engine/scheduler.cjs");
module.exports=function createScheduler({WorkloadModel,io}) {
  let busy=false;
  async function runSchedulerOnce(){
    if(busy) return {ok:false,reason:"Scheduler busy"};
    busy=true;
    try {
      const jobs=await WorkloadModel.find({status:"pending"}).sort({priority:-1,submittedAt:1,_id:1});
      let scheduled=0;
      for(const job of jobs) if((await scheduleNewWorkload(io,job)).success) scheduled++;
      return {ok:true,scheduled,examined:jobs.length};
    } finally {busy=false;}
  }
  let interval;
  function startAuto(){if(!interval) interval=setInterval(()=>runSchedulerOnce().catch(console.error),15000);}
  function stopAuto(){clearInterval(interval);interval=null;}
  return {runSchedulerOnce,startAuto,stopAuto};
};
