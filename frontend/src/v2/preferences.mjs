export function normalizePreferences(value={}){return {theme:value.theme==="dark"?"dark":"light",refresh:[30,60,120].includes(value.refresh)?value.refresh:60};}
export function statusRows(analytics){return Object.entries(analytics?.statusCounts||{}).filter(([,n])=>Number.isInteger(n)&&n>=0).sort(([a],[b])=>a.localeCompare(b)).map(([name,count])=>({name,count}));}
