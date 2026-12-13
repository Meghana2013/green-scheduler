import React,{useState,useEffect,useCallback,useRef} from "react";
import {io} from "socket.io-client";
import Shell from "./Shell";
import {Overview,Analytics} from "./Overview";
import {Workloads,Clusters} from "./Management";
import {request,base} from "./api";
import "./dashboard.css";
export default function Dashboard(){
 const [page,setPage]=useState("overview"),[dark,setDark]=useState(()=>localStorage.getItem("caspian-theme")==="dark"),[data,setData]=useState({}),[error,setError]=useState(""),[busy,setBusy]=useState(true);
 const generation=useRef(0);
 const refresh=useCallback(async()=>{const seq=++generation.current;setBusy(true);const keys=["workloads","clusters","analytics"];const results=await Promise.allSettled(keys.map(k=>request(k)));if(seq!==generation.current)return;setData(prev=>({...prev,...Object.fromEntries(results.flatMap((r,i)=>r.status==="fulfilled"?[[keys[i],r.value]]:[]))}));setError(results.flatMap((r,i)=>r.status==="rejected"?[keys[i]+": "+r.reason.message]:[]).join(" · "));setBusy(false)},[]);
 useEffect(()=>{refresh();const socket=io(base);const events=["workload:new","workload:update","clusters:update","cluster:created","cluster:updated","connect"];events.forEach(e=>socket.on(e,refresh));const timer=setInterval(refresh,60000);return()=>{generation.current++;clearInterval(timer);socket.disconnect()}},[refresh]);
 useEffect(()=>{localStorage.setItem("caspian-theme",dark?"dark":"light")},[dark]);
 return <Shell page={page} setPage={setPage} dark={dark} toggle={()=>setDark(v=>!v)} refresh={refresh} busy={busy}>{busy&&<p role="status" className="cv-muted">Refreshing records…</p>}{error&&<p role="alert" className="cv-error">Data may be unavailable or stale: {error}</p>}{page==="overview"?<Overview {...data}/>:page==="workloads"?<Workloads {...data} refresh={refresh}/>:page==="clusters"?<Clusters {...data} refresh={refresh}/>:<Analytics {...data}/>}</Shell>;
}
