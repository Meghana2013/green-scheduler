const {randomUUID}=require("node:crypto");
function createOperations({connected,log=console.log,deadlineMs=30000}){
 let draining=false,active=0,total=0,errors=0,timeouts=0,aborted=0,latencyMs=0,shutdownPromise;
 const snapshot=()=>({draining,active,total,errors,timeouts,aborted,latencyMs,databaseReady:connected()});
 function middleware(req,res,next){
 const id=randomUUID(),start=performance.now();res.setHeader("X-Request-ID",id);req.requestId=id;
 if(draining||!connected())return res.status(503).json({error:"Service unavailable"});
 active++;total++;let done=false;
 const timer=setTimeout(()=>{timeouts++;req.timedOut=true;res.destroy();},deadlineMs);timer.unref();
 const finish=()=>{if(done)return;done=true;clearTimeout(timer);active--;const elapsed=Math.round(performance.now()-start);latencyMs+=elapsed;if(res.statusCode>=500)errors++;if(!res.writableFinished)aborted++;log(JSON.stringify({event:"http.request",requestId:id,method:["GET","POST","PUT","PATCH","DELETE","OPTIONS","HEAD"].includes(req.method)?req.method:"OTHER",status:res.writableFinished?res.statusCode:0,durationMs:elapsed}));};
 res.once("finish",finish);res.once("close",finish);next();
 }
 function shutdown({stop,close,disconnect,force,graceMs=35000}){
 if(shutdownPromise)return shutdownPromise;draining=true;
 shutdownPromise=(async()=>{let timer;try{stop();await Promise.race([Promise.resolve().then(close),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Shutdown deadline")),graceMs);})]);await disconnect();return true;}catch{force();return false;}finally{clearTimeout(timer);}})();return shutdownPromise;
 }
 return {middleware,snapshot,ready:()=>!draining&&connected(),shutdown};
}
module.exports={createOperations};
