function databaseUrl(env = process.env) {
  const url = env.MONGO_URL;
  if (!url || !/^mongodb(?:\+srv)?:\/\//.test(url)) throw new Error("Set a valid MONGO_URL");
  return url;
}
async function connectDatabase(mongoose, env = process.env, onClient=()=>{}) {
  const client=new mongoose.mongo.MongoClient(databaseUrl(env), { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, socketTimeoutMS: 30000, maxPoolSize: 20, waitQueueTimeoutMS: 5000 });
  onClient(client);try{await client.connect();mongoose.connection.setClient(client);mongoose.connection.config.autoIndex=env.NODE_ENV!=="production";mongoose.connection.config.autoCreate=env.NODE_ENV!=="production";return mongoose;}catch(e){await client.close();throw e;}
}
module.exports = { databaseUrl, connectDatabase };
