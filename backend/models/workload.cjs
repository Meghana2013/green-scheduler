const mongoose = require("mongoose");

const WorkloadSchema = new mongoose.Schema({
  id: String,
  name: String,
  type: String,
  cluster: String,
  status: String,
  carbonSaved: String,
  submittedAt: { type: Date, default: Date.now }
});

// Prevent OverwriteModelError
module.exports =
  mongoose.models.Workload || mongoose.model("Workload", WorkloadSchema);
