// Offline JSON only. No database connection, credentials, or write mode.
const fs=require("node:fs"),{plan}=require("../services/legacy-dry-run.cjs");
try{if(process.argv.length!==4)throw Error("Usage: node scripts/legacy-dry-run.cjs snapshot.json mapping.json");const [snapshot,mapping]=process.argv.slice(2).map(p=>JSON.parse(fs.readFileSync(p,"utf8")));const report=plan(snapshot,mapping);console.log(JSON.stringify(report,null,2));if(!report.ready)process.exitCode=2;}catch(e){console.error("Dry run rejected: "+e.message);process.exitCode=1;}
