let token=null;
export const setToken=value=>{token=value;};
const base=(import.meta.env.VITE_API_BASE_URL||"http://localhost:5000").replace(/\/$/,"");
export async function request(path,method="GET",body){
 const sentToken=token;
 const res=await fetch(base+"/api/"+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(res.status===401&&sentToken&&token===sentToken){setToken(null);window.dispatchEvent(new Event('caspian-session-expired'));}
 const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error((Array.isArray(data.errors)?data.errors.join(", "):null)||data.error||"Request failed ("+res.status+")");return data;
}
export {base};
