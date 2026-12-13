import React,{useState,useEffect,useCallback,useRef} from "react";
import {io} from "socket.io-client";
import Intelligence from "./Intelligence";
import Preferences from "./Preferences";
import {normalizePreferences} from "./preferences.mjs";
import Shell from "./Shell";
import {Overview,Analytics} from "./Overview";
import {Workloads,Clusters} from "./Management";
import {request,base} from "./api";
import "./dashboard.css";
export default function Dashboard({role}){
 const [page,setPage]=useState("overview"),[dark,setDark]=useState(()=>localStorage.getItem("caspian-theme")==="dark"),[data,setData]=useState({}),[error,setError]=useState(""),[busy,setBusy]=useState(true);
 const [interval,setIntervalSeconds]=useState(()=>normalizePreferences({refresh:Number(localStorage.getItem("caspian-refresh"))}).refresh);
 const generation=useRef(0);
 const refresh=useCallback(async()=>{const seq=++generation.current;setBusy(true);const keys=["workloads","clusters","analytics"];const results=await Promise.allSettled(keys.map(k=>request(k)));if(seq!==generation.current)return;setData(prev=>({...prev,...Object.fromEntries(results.flatMap((r,i)=>r.status==="fulfilled"?[[keys[i],r.value]]:[]))}));setError(results.flatMap((r,i)=>r.status==="rejected"?[keys[i]+": "+r.reason.message]:[]).join(" · "));setBusy(false)},[]);
 useEffect(()=>{refresh();const timer=setInterval(refresh,interval*1000);return()=>{generation.current++;clearInterval(timer);}},[refresh,interval]);
 useEffect(()=>{localStorage.setItem("caspian-refresh",String(interval))},[interval]);
 useEffect(()=>{localStorage.setItem("caspian-theme",dark?"dark":"light")},[dark]);
 return <Shell role={role} page={page} setPage={setPage} dark={dark} toggle={()=>setDark(v=>!v)} refresh={refresh} busy={busy}>{busy&&<p role="status" className="cv-muted">Refreshing records…</p>}{error&&<p role="alert" className="cv-error">Data may be unavailable or stale: {error}</p>}{page==="overview"?<Overview {...data}/>:page==="workloads"&&["admin","operator"].includes(role)?<Workloads {...data} refresh={refresh}/>:page==="clusters"&&["admin","operator"].includes(role)?<Clusters {...data} refresh={refresh}/>:page==="intelligence"&&["admin","operator","analyst"].includes(role)?<Intelligence/>:page==="preferences"&&role==="admin"?<Preferences dark={dark} toggle={()=>setDark(v=>!v)} interval={interval} setIntervalSeconds={setIntervalSeconds}/>:<Analytics {...data}/>}</Shell>;
}
