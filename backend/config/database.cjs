function databaseUrl(env = process.env) {
  const url = env.MONGO_URL;
  if (!url || !/^mongodb(?:\+srv)?:\/\//.test(url)) throw new Error("Set a valid MONGO_URL");
  return url;
}
async function connectDatabase(mongoose, env = process.env) {
  return mongoose.connect(databaseUrl(env), { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, socketTimeoutMS: 30000, maxPoolSize: 20, waitQueueTimeoutMS: 5000, autoIndex: env.NODE_ENV !== "production", autoCreate: env.NODE_ENV !== "production" });
}
module.exports = { databaseUrl, connectDatabase };
