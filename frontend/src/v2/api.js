let token=null;
export const setToken=value=>{token=value;};
const base=(import.meta.env.VITE_API_BASE_URL||"http://localhost:5000").replace(/\/$/,"");
export async function request(path,method="GET",body){
 const res=await fetch(base+"/api/"+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error((Array.isArray(data.errors)?data.errors.join(", "):null)||data.error||"Request failed ("+res.status+")");return data;
}
export {base};
