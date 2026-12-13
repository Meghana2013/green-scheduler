// Read-only extraction. Caller supplies an isolated database and snapshot transaction.
const collections=["organizations","clusters","workloads","settings","carbonreadings"];
function normalize(value){
 if(value instanceof Date){if(!Number.isFinite(value.getTime()))throw Error("Invalid BSON date");return value.toISOString();}
 if(value?._bsontype==="ObjectId")return value.toHexString();
 if(value===null||typeof value==="string"||typeof value==="boolean")return value;
 if(typeof value==="number"){if(!Number.isFinite(value))throw Error("Nonfinite BSON number");return value;}
 if(Array.isArray(value))return value.map(normalize);
 if(value&&Object.getPrototypeOf(value)===Object.prototype)return Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalize(value[k])]));
 throw Error("Unsupported BSON value");
}
async function snapshot(db,session){
 if(!/^caspian_migration_test_[a-f0-9]{16}$/.test(db.databaseName)||!session?.inTransaction())throw Error("Isolated migration snapshot transaction required");
 const result={};
 for(const name of collections){const rows=await db.collection(name).find({},{session}).sort({_id:1}).limit(10001).toArray();if(rows.length>10000)throw Error("Snapshot collection limit exceeded");result[name]=rows.map(normalize);}
 return result;
}
module.exports={snapshot,normalize,collections};
