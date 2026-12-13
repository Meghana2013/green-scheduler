let token=null,organization=null;
export const setOrganization=id=>{organization=id;};
export const setToken=value=>{token=value;};
const base=(import.meta.env.VITE_API_BASE_URL||"http://localhost:5000").replace(/\/$/,"");
export async function request(path,method="GET",body,responseType="json"){
 const sentToken=token,sentOrganization=organization;
 const res=await fetch(base+"/api/"+path,{method,headers:{"Content-Type":"application/json",...(organization?{"X-Organization-Id":organization}:{}),...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(res.status===401&&sentToken&&token===sentToken){setToken(null);window.dispatchEvent(new Event('caspian-session-expired'));}
 if(sentToken!==token||sentOrganization!==organization)throw new Error("Workspace or session changed");
 if(res.ok&&responseType==="text"){const data=await res.text();if(sentToken!==token||sentOrganization!==organization)throw new Error("Workspace or session changed");return data;}
 const data=await res.json().catch(()=>({}));if(sentToken!==token||sentOrganization!==organization)throw new Error("Workspace or session changed");if(!res.ok)throw new Error((Array.isArray(data.errors)?data.errors.join(", "):null)||data.error||"Request failed ("+res.status+")");return data;
}
export {base};
