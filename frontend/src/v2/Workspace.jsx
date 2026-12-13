import {useEffect,useState} from "react";
import Audit from "./Audit";
import Onboarding from "./Onboarding";
import Billing from "./Billing";
import Team from "./Team";
import Dashboard from "./Dashboard";
import {request,setOrganization} from "./api";
export default function Workspace(){const [list,L]=useState([]),[id,I]=useState(""),[error,E]=useState("");useEffect(()=>{let live=true;setOrganization(null);request("organizations").then(v=>{if(live)L(v)}).catch(e=>{if(live)E(e.message)});return()=>{live=false;setOrganization(null)}},[]);const reload=()=>request("organizations").then(L).catch(e=>E(e.message));const selected=list.find(x=>x.id===id);return <>{selected?.role==="admin"&&<Audit key={"audit"+id}/>}<Onboarding key={"onboarding"+id} selected={selected}/><Billing key={"billing"+id} selected={selected}/><Team key={id} selected={selected} reload={reload}/><label>Workspace <select aria-label="Workspace" value={id} onChange={e=>{setOrganization(e.target.value||null);I(e.target.value)}}><option value="">Select workspace</option>{list.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>{error&&<p role="alert">{error}</p>}{selected&&selected.role!=="member"?<Dashboard key={id} role={selected.role}/>:<p>No authorized workspace selected.</p>}</>;}
