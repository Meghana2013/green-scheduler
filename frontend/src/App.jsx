import {useState,useEffect} from "react";
import {BrowserRouter,Routes,Route,Navigate} from "react-router-dom";
import Landing from "./v2/Landing";
import Dashboard from "./v2/Dashboard";
import Auth from "./v2/Auth";
import {request,setToken} from "./v2/api";
export default function App(){const [role,R]=useState(null),[error,E]=useState("");useEffect(()=>{const expire=()=>{R(null);E("Session expired. Sign in again.");};window.addEventListener("caspian-session-expired",expire);return()=>window.removeEventListener("caspian-session-expired",expire);},[]);async function logout(){try{await request("auth/logout","POST");setToken(null);R(null);E("");}catch(e){E(e.message);}}return <BrowserRouter><Routes><Route path="/" element={<Landing/>}/><Route path="/login" element={role?<Navigate to="/dashboard" replace/>:<Auth onLogin={R}/>}/><Route path="/dashboard" element={!role?<Navigate to="/login" replace/>:<><div style={{padding:12}}><button onClick={logout}>Sign out</button><span role="status">{error}</span></div>{["admin","operator","analyst","viewer"].includes(role)?<Dashboard role={role}/>:<main style={{padding:32}}>Account created. Shared workspace access is not granted until an administrator authorizes it.</main>}</>}/><Route path="/legacy" element={<Navigate to="/dashboard" replace/>}/></Routes></BrowserRouter>}
