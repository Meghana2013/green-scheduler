function validateCluster(body, partial=false){
 const errors=[]; const allowed=["name","location","energy","status","cpuCapacity","memoryCapacity","carbonIntensity","latitude","longitude"];
 if(!body || typeof body!=="object" || Array.isArray(body)) return ["Invalid cluster body"];
 for(const key of Object.keys(body)) if(!allowed.includes(key)) errors.push("Unsupported field: "+key);
 for(const key of ["name","location"]) if((!partial||key in body)&&(typeof body[key]!=="string"||!body[key].trim()||body[key].length>120)) errors.push("Invalid "+key);
 for(const key of ["cpuCapacity","memoryCapacity","carbonIntensity"]) if((!partial||key in body)&&(!Number.isFinite(body[key])||body[key]<(key==="carbonIntensity"?0:Number.MIN_VALUE))) errors.push("Invalid "+key);
 if("status" in body&&!["active","inactive","maintenance"].includes(body.status)) errors.push("Invalid status");
 for(const [key,max] of [["latitude",90],["longitude",180]]) if(key in body&&(!Number.isFinite(body[key])||Math.abs(body[key])>max)) errors.push("Invalid "+key);
 if("energy" in body&&(typeof body.energy!=="string"||body.energy.length>120)) errors.push("Invalid energy");
 return errors;
}
module.exports={validateCluster};
