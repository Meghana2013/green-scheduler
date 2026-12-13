const mongoose = require("mongoose");

const ClusterSchema = new mongoose.Schema({
  tenantId: {type: mongoose.Schema.Types.ObjectId, immutable:true, required:true, index:true},
  name: String,
  location: String,
  carbon: String,
  workloads: Number,
  energy: String,
  status: String,
  cpuCapacity: Number,
  memoryCapacity: Number,
  cpuAllocated: { type: Number, default: 0 },
  memoryAllocated: { type: Number, default: 0 },
  carbonIntensity: Number,
  carbonReading: { intensity:Number, observedAt:Date, estimated:Boolean, zone:String, source:String, fetchedAt:Date, latitude:Number, longitude:Number },
  latitude: Number,
  longitude: Number
});

ClusterSchema.index({tenantId:1,status:1});
module.exports = mongoose.models.Cluster || mongoose.model("Cluster", ClusterSchema);
