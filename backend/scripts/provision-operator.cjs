// Explicit local-only CLI. Never invoked by server or CI.
const mongoose=require("mongoose");
const {provisionOperator}=require("../services/auth-hardening.cjs");
async function main(){const url=process.env.MONGO_URL||"";if(process.env.ALLOW_LOCAL_OPERATOR_PROVISION!=="true"||!/^mongodb:\/\/127\.0\.0\.1:27017\/caspian_dev(?:_[a-z0-9]+)?$/.test(url))throw Error("Local development database required");const password=process.env.OPERATOR_PASSWORD,email=process.env.OPERATOR_EMAIL;delete process.env.OPERATOR_PASSWORD;await mongoose.connect(url,{serverSelectionTimeoutMS:5000});try{const User=require("../models/User.cjs");await User.init();await provisionOperator(User,email,password,process.env.OPERATOR_ROLE||'operator');console.log("Operator created");}finally{await mongoose.disconnect();}}
if(require.main===module)main().catch(()=>{console.error("Operator provisioning failed");process.exitCode=1;});
