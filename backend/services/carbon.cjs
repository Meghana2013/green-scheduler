const MAX_AGE=2*60*60*1000;
function fresh(r,now=Date.now()){const t=Date.parse(r?.observedAt);return Number.isFinite(r?.intensity)&&r.intensity>=0&&r.estimated===false&&Number.isFinite(t)&&t<=now&&now-t<=MAX_AGE;}
function createCarbonClient({fetcher=globalThis.fetch,clock=Date.now,token=process.env.ELECTRICITY_MAPS_API_KEY}={}){
 const cache=new Map(),pending=new Map();let blockedUntil=0;
 async function lookup(lat,lon){
 if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)throw new Error("Invalid coordinates");
 if(!token)throw new Error("Carbon API not configured");
 const key=lat+","+lon,now=clock(),hit=cache.get(key);
 if(hit&&now-hit.fetchedAt<300000&&fresh(hit,now))return hit;
 if(pending.has(key))return pending.get(key);
 if(now<blockedUntil)throw new Error("Carbon provider rate limited");
 const task=(async()=>{const url=new URL("https://api.electricitymaps.com/v5/carbon-intensity/actuals/latest");url.search=new URLSearchParams({lat:String(lat),lon:String(lon),disableEstimations:"true",emissionFactorType:"lifecycle",flowTraced:"true"});
 const res=await fetcher(url,{headers:{"auth-token":token},signal:AbortSignal.timeout(10000),redirect:"error"});
 if(res.status===429){const raw=res.headers.get("retry-after");const seconds=Number(raw);blockedUntil=clock()+Math.max(60000,raw&&Number.isFinite(seconds)?seconds*1000:0,Date.parse(raw)-clock()||0);throw new Error("Carbon provider rate limited");}
 if(!res.ok)throw new Error("Carbon provider unavailable");
 const b=await res.json(),d=b.data;
 const r={intensity:d?.value,observedAt:d?.datetime,estimated:d?.isEstimated,zone:b.zone,source:"Electricity Maps",fetchedAt:clock(),latitude:lat,longitude:lon};
 if(!fresh(r,clock())||!r.zone||b.flowTraced!==true||b.emissionFactorType!=="lifecycle")throw new Error("Unusable carbon reading");
 if(cache.size>=1000)cache.delete(cache.keys().next().value);cache.set(key,r);return r;
 })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
 }
 return {lookup};
}
module.exports={createCarbonClient,fresh,MAX_AGE};
