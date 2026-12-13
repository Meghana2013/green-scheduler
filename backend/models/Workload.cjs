const mongoose = require("mongoose");

const WorkloadSchema = new mongoose.Schema({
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
module.exports =
  mongoose.models.Workload || mongoose.model("Workload", WorkloadSchema);
