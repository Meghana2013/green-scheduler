require("dotenv").config();
const mongoose=require("mongoose");
const {auditAllocations}=require("../engine/reconciliation.cjs");
async function main(){
 const url=process.env.MONGO_URL;
 if(url!=="mongodb://127.0.0.1:27017/caspian_dev?replicaSet=rs0")throw new Error("Only disposable local replica set allowed");
 await mongoose.connect(url);
 try{const Cluster=require("../models/cluster.cjs"),Workload=require("../models/Workload.cjs");console.log(JSON.stringify(auditAllocations(await Cluster.find().lean(),await Workload.find().lean()),null,2));}finally{await mongoose.disconnect();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
