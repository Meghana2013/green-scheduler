// backend/engine/scheduler.js
const Cluster = require("../models/cluster.cjs");
const Workload = require("../models/Workload.cjs");

const { getCarbonIntensity } = require("../services/carbon.cjs");

async function getCarbonIntensityForCluster(cluster) {
  if (!cluster.latitude || !cluster.longitude) {
    console.log("Cluster missing coordinates:", cluster.name);
    return 100; // fallback
  }

  const carbon = await getCarbonIntensity(cluster.latitude, cluster.longitude);
  return carbon || 100; // fallback if API fails
}


async function chooseBestCluster() {
  const clusters = await Cluster.find().lean();

  if (!clusters.length) return null;

  let best = null;
  let bestScore = Infinity;

  for (const c of clusters) {
    const carbon = await getCarbonIntensityForCluster(c);
    const score = carbon / (c.workloads + 1); // simple load-balancing

    if (score < bestScore) {
      best = c;
      bestScore = score;
    }
  }

  return best;
}

async function scheduleNewWorkload(io, workload) {
  const bestCluster = await chooseBestCluster();

  if (!bestCluster) {
    workload.status = "pending";
    await workload.save();
    return { success: false, reason: "No clusters available" };
  }

  // Update workload
  workload.cluster = bestCluster.name;
  workload.status = "running";
  workload.carbonSaved = (Math.random() * 3 + 1).toFixed(1) + " kg";
  await workload.save();

  // Update cluster workload count
  await Cluster.updateOne(
    { _id: bestCluster._id },
    { $inc: { workloads: 1 } }
  );

  // Emit real-time updates
  const allClusters = await Cluster.find().lean();
  const allWorkloads = await Workload.find().sort({ submittedAt: -1 }).lean();

  io.emit("clusters:update", allClusters);
  io.emit("workloads:update", allWorkloads);

  return { success: true, cluster: bestCluster };
}

module.exports = { scheduleNewWorkload };
