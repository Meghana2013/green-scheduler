import React from "react";
import {LayoutDashboard,Layers,Server,BarChart3,Leaf,Moon,Sun,RefreshCw} from "lucide-react";
const nav=[["overview",LayoutDashboard,"Overview"],["workloads",Layers,"Workloads"],["clusters",Server,"Clusters"],["analytics",BarChart3,"Analytics"]];
export default function Shell({page,setPage,dark,toggle,refresh,busy,children}){
 return <div className={"cv-shell "+(dark?"cv-dark":"")}><aside className="cv-sidebar"><div className="cv-brand"><Leaf/> CASPIAN <small> / 02</small></div><p className="cv-muted">WORKSPACE</p><nav>{nav.map(([id,Icon,label])=><button key={id} aria-current={page===id?"page":undefined} onClick={()=>setPage(id)}><Icon size={19}/>{label}</button>)}</nav><div className="cv-sidefoot">Carbon-aware orchestration<br/><small>Development workspace</small></div></aside><main className="cv-main"><header className="cv-top"><span>Workspace / {page}</span><div><button aria-label="Refresh data" disabled={busy} onClick={refresh}><RefreshCw size={18}/></button><button aria-label="Toggle theme" onClick={toggle}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button></div></header>{children}</main></div>;
}
