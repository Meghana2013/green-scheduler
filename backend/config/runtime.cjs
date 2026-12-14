const {isIP}=require("node:net");
function validate(env=process.env){
 const fail=k=>{throw Error("Invalid configuration: "+k);};
 const mode=env.NODE_ENV||"development";if(!["development","test","production"].includes(mode))fail("NODE_ENV");
 const production=mode==="production";
 const port=env.PORT??"5000";if(!/^[0-9]+$/.test(port)||Number(port)<1||Number(port)>65535)fail("PORT");
 const key=env.AUDIT_HMAC_KEY;if(!key||Buffer.byteLength(key)<32||(production&&(!/^[a-fA-F0-9]{64,}$/.test(key)||new Set(key.toLowerCase()).size<8)))fail("AUDIT_HMAC_KEY");
 if(env.OPERATIONS_TOKEN!==undefined&&(Buffer.byteLength(env.OPERATIONS_TOKEN)<32||env.OPERATIONS_TOKEN===key))fail("OPERATIONS_TOKEN");
 const days=env.AUDIT_RETENTION_DAYS??"90";if(!/^\d+$/.test(days)||Number(days)<1||Number(days)>3650)fail("AUDIT_RETENTION_DAYS");
 const flags=["ENABLE_MFA","ENABLE_ACCOUNT_RECOVERY","ENABLE_K8S","ENABLE_CARBON_REFRESH","ENABLE_CARBON_AUTO","ENABLE_INTELLIGENCE","ENABLE_REGISTRATION","ENABLE_PAYMENTS","ENABLE_EMAIL"];
 for(const k of flags){if(env[k]!==undefined&&!["true","false"].includes(env[k]))fail(k);if(["ENABLE_MFA","ENABLE_ACCOUNT_RECOVERY","ENABLE_K8S","ENABLE_CARBON_AUTO","ENABLE_PAYMENTS","ENABLE_EMAIL"].includes(k)&&env[k]==="true")fail(k);}
 if(env.ENABLE_CARBON_REFRESH==="true"&&!env.ELECTRICITY_MAPS_API_KEY?.trim())fail("ELECTRICITY_MAPS_API_KEY");
 const raw=env.ALLOWED_ORIGINS??(production?"":"http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173");
 const origins=raw.split(",").map(x=>x.trim());for(const x of origins){let u;try{u=new URL(x);}catch{fail("ALLOWED_ORIGINS");}if(u.origin!==x||!["http:","https:"].includes(u.protocol)||(production&&u.protocol!=="https:"))fail("ALLOWED_ORIGINS");}
 const proxies=env.TRUSTED_PROXY_IPS?env.TRUSTED_PROXY_IPS.split(",").map(x=>x.trim()):[];
 if(proxies.some(x=>!isIP(x)||x==="0.0.0.0"||x==="::")||production&&!proxies.length)fail("TRUSTED_PROXY_IPS");
 const uri=env.MONGO_URL;if(typeof uri!=="string"||!/^mongodb(?:\+srv)?:\/\/[^\s]+$/.test(uri))fail("MONGO_URL");
 // Driver parser validates multi-host MongoDB syntax without opening a connection.
 let client;try{client=new (require("mongoose").mongo.MongoClient)(uri);}catch{fail("MONGO_URL");}
 const opts=client.options;
 // Driver options may omit TLS flags after translating them to Node TLS options.
 const query=new URLSearchParams(uri.includes("?")?uri.slice(uri.indexOf("?")+1):"");
 if(production){for(const [name,value] of query){const k=name.toLowerCase();if(["tlsallowinvalidcertificates","tlsallowinvalidhostnames","tlsinsecure","tlsdisablecertificaterevocationcheck","tlsdisableocspendpointcheck"].includes(k)&&value.toLowerCase()!=="false")fail("MONGO_URL");if(["tls","ssl"].includes(k)&&value.toLowerCase()!=="true")fail("MONGO_URL");}if(opts.rejectUnauthorized===false||opts.checkServerIdentity!==undefined)fail("MONGO_URL");}

 if(!/^[^?]+\/[^/?]+(?:\?|$)/.test(uri.replace(/^mongodb(?:\+srv)?:\/\//,""))||!opts.dbName||["admin","local","config"].includes(opts.dbName))fail("MONGO_URL");
 if(production&&(!opts.credentials?.username||!opts.credentials?.password||opts.tls!==true||opts.tlsAllowInvalidCertificates||opts.tlsAllowInvalidHostnames||opts.tlsInsecure||opts.directConnection))fail("MONGO_URL");
 return Object.freeze({production,port:Number(port),origins:origins.join(","),proxies:Object.freeze(proxies)});
}
function transport(config){return (req,res,next)=>{if(config.production&&!req.secure)return res.status(403).json({error:"HTTPS required"});if(config.production)res.setHeader("Strict-Transport-Security","max-age=31536000");next();};}
module.exports={validate,transport};
