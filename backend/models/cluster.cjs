const mongoose = require("mongoose");

const ClusterSchema = new mongoose.Schema({
  name: String,
  location: String,
  carbon: String,
  workloads: Number,
  energy: String,
  status: String,
  latitude: Number,
  longitude: Number
});

module.exports = mongoose.models.Cluster || mongoose.model("Cluster", ClusterSchema);


// Prevent OverwriteModelError
module.exports =
  mongoose.models.Cluster || mongoose.model("Cluster", ClusterSchema);
