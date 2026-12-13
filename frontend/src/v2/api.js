let token=null,organization=null,generation=0;
export const setOrganization=id=>{if(organization!==id)generation++;organization=id;};
export const setToken=value=>{if(token!==value)generation++;token=value;};
const base=(import.meta.env.VITE_API_BASE_URL||"http://localhost:5000").replace(/\/$/,"");
export async function request(path,method="GET",body,responseType="json",extraHeaders={}){
 const sentToken=token,sentOrganization=organization,sentGeneration=generation;
 const res=await fetch(base+"/api/"+path,{method,headers:{...extraHeaders,"Content-Type":"application/json",...(organization?{"X-Organization-Id":organization}:{}),...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(res.status===401&&sentToken&&token===sentToken&&sentGeneration===generation){setToken(null);window.dispatchEvent(new Event('caspian-session-expired'));}
 if(sentGeneration!==generation||sentToken!==token||sentOrganization!==organization)throw new Error("Workspace or session changed");
 if(res.ok&&responseType==="text"){const data=await res.text();if(sentGeneration!==generation||sentToken!==token||sentOrganization!==organization)throw new Error("Workspace or session changed");return data;}
 const data=await res.json().catch(()=>({}));if(sentGeneration!==generation||sentToken!==token||sentOrganization!==organization)throw new Error("Workspace or session changed");if(!res.ok)throw new Error((Array.isArray(data.errors)?data.errors.join(", "):null)||data.error||"Request failed ("+res.status+")");return data;
}
export {base};

export function workloadSubmitter(){let pending=null;return async body=>{const fingerprint=JSON.stringify(body);if(!pending||pending.fingerprint!==fingerprint||pending.generation!==generation)pending={fingerprint,generation,key:crypto.randomUUID()};const current=pending;const result=await request("workloads","POST",body,"json",{"Idempotency-Key":current.key});if(pending===current)pending=null;return result;};}
