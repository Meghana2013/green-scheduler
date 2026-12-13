const {timingSafeEqual,createHash}=require("node:crypto");
function authorized(header,secret){if(typeof secret!=="string"||secret.length<32||typeof header!=="string")return false;const hash=s=>createHash("sha256").update(s).digest();return timingSafeEqual(hash(header),hash("Bearer "+secret));}
function createCollector({collect,intervalMs=900000,onError=()=>{}}){let running=false,timer;async function run(){if(running)return null;running=true;try{return await collect()}finally{running=false}}function start(){if(timer)return;timer=setInterval(()=>run().catch(onError),intervalMs);timer.unref?.();}function stop(){clearInterval(timer);timer=undefined;}return {run,start,stop};}
module.exports={authorized,createCollector};
