function databaseUrl(env = process.env) {
 const url=env.MONGO_URL;
 if(!url||!/^mongodb(?:\+srv)?:\/\//.test(url))throw new Error("Set a valid MONGO_URL");
 return url;
}
async function connectDatabase(mongoose,env=process.env,onClient){
 const url=databaseUrl(env),options={serverSelectionTimeoutMS:10000,connectTimeoutMS:10000,socketTimeoutMS:30000,maxPoolSize:20,waitQueueTimeoutMS:5000},modelOptions={autoIndex:env.NODE_ENV!=="production",autoCreate:env.NODE_ENV!=="production"};
 if(!onClient)return mongoose.connect(url,{...options,...modelOptions});
 const client=new mongoose.mongo.MongoClient(url,options);
 Object.assign(mongoose.connection.config,modelOptions);
 onClient(client);
 try{await client.connect();mongoose.connection.setClient(client);return mongoose;}catch(e){await client.close();throw e;}
}
module.exports={databaseUrl,connectDatabase};
