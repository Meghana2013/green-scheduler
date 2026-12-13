const mongoose = require("mongoose");

const WorkloadSchema = new mongoose.Schema({
  tenantId: {type: mongoose.Schema.Types.ObjectId, immutable:true, required:true, index:true},
  idempotencyKey: {type:String,immutable:true,select:false},
  requestDigest: {type:String,immutable:true,select:false},
  id: String,
  name: String,
  type: String,
  cpu: { type: Number, min: 0 },
  memory: { type: Number, min: 0 },
  deadline: Date,
  priority: { type: Number, default: 1 },
  clusterScore: Number,
  cluster: String,
  targetCluster: String,
  assignedClusterId: String,
  schedulingReason: String,
  carbonIntensity: Number,
  carbonSavedGrams: { type: Number, default: null },
  scheduledAt: Date,
  cancelledAt: Date,
  allocationVersion: Number,
  k8sUid: String,
  completedAt: Date,
  durationHours: Number,
  allocationReleasedAt: Date,
  status: { type: String, default: "pending" },
  carbonSaved: String,
  submittedAt: { type: Date, default: Date.now }
});

// Prevent OverwriteModelError
WorkloadSchema.index({tenantId:1,status:1});
WorkloadSchema.index({tenantId:1,idempotencyKey:1},{unique:true,partialFilterExpression:{idempotencyKey:{$type:'string'}}});
module.exports =
  mongoose.models.Workload || mongoose.model("Workload", WorkloadSchema);
