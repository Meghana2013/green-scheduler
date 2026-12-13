// index.cjs
require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const createK8sClient = require("./services/k8s/k8sClient.cjs");
const createScheduler = require("./services/scheduler.cjs");

// Models
const Cluster = require("./models/cluster.cjs");
const Workload = require("./models/Workload.cjs");

// Express app setup
const app = express();
app.use(cors());
app.use(express.json());

// HTTP + Socket server
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

// ---------------------------
// 1️⃣ CONNECT TO MONGODB
// ---------------------------
mongoose
  .connect(process.env.MONGO_URL || "mongodb://127.0.0.1:27017/caspian")
  .then(() => console.log("MongoDB connected ✔"))
  .catch((err) => console.error("MongoDB error:", err.message));

// ---------------------------
// 2️⃣ INITIALIZE KUBERNETES (SAFE MODE)
// ---------------------------
let k8sClient = process.env.ENABLE_K8S === "true" ? createK8sClient() : null; // returns null if kubeconfig missing
let cleanupService = null;

// Only create cleanup service if Kubernetes client works
if (k8sClient) {
  const createCleanupService = require("./services/k8s/cleanup.cjs");
  cleanupService = createCleanupService({
    k8sApi: k8sClient.k8sApi,
  });
  // Automatic cleanup disabled until ownership-scoped deletion is implemented.
} else {
  console.log("⚠ Kubernetes disabled — no kubeconfig found.");
}

// ---------------------------
// 3️⃣ SCHEDULER SETUP
// ---------------------------
let scheduler = createScheduler({
  ClusterModel: Cluster,
  WorkloadModel: Workload,
  io,
  k8s: k8sClient, // may be null (safe)
});

// Start scheduler auto mode ONLY if Kubernetes is connected
if (scheduler && k8sClient) {
  scheduler.startAuto();
  console.log("Scheduler auto-run enabled ✔");
} else {
  console.log("⚠ Scheduler auto-run disabled (Kubernetes not available).");
}

// ---------------------------
// 4️⃣ ROUTES
// ---------------------------

// Analytics API (always available)
app.use("/api/analytics", require("./routes/analytics.cjs")(io));

// Clusters API
app.use("/api/clusters", require("./routes/clusters.cjs")(io));

// Workloads API
app.use("/api/workloads", require("./routes/workloads.cjs")(io));

// Scheduler Route
app.use("/api/scheduler", require("./routes/scheduler.cjs")(io, Cluster, Workload, scheduler));

app.use("/api/settings", require("./routes/settingsRoutes.cjs"));

// Kubernetes Cleanup Route (ONLY IF K8s connected)
if (k8sClient) {
  const k8sCleanupRoute = require("./routes/k8sCleanup.cjs")(
    cleanupService,
    k8sClient.k8sApi
  );
  app.use("/api/k8s", k8sCleanupRoute);
} else {
  console.log("⚠ /api/k8s routes disabled — Kubernetes offline");
}
const createMetricsService = require("./services/k8s/metrics.cjs");

let metricsService = createMetricsService({
  k8sApi: k8sClient ? k8sClient.k8sApi : null
});

const metricsRoute = require("./routes/metrics.cjs")(metricsService);
app.use("/api/metrics", metricsRoute);

// 4️⃣ ROUTES (your existing routes above)

// --- DEMO LOGS API (add here) ---
app.get("/api/logs/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const workload = await Workload.findById(id);
    if (!workload) {
      return res.status(404).json({ error: "Workload not found, no logs available." });
    }

    const demoLogs = [
      `Workload "${workload.name}" scheduling initiated...`,
      `Classified as: ${workload.type.toUpperCase()}`,
      `Evaluating cluster carbon scores...`,
      `Selected cluster: ${workload.cluster?.name || "AUTO-SELECTED (Greenest available)"}`,
      `Allocated CPU: ${workload.cpu} cores, Memory: ${workload.memory} GB`,
      `Deployment simulated on cluster ✔`,
      `Carbon saved estimate: ~2 kg CO₂`,
      `Workload execution simulated successfully ✔`,
      `Demo logs generated at: ${new Date().toLocaleTimeString()}`
    ];

    return res.json({ logs: demoLogs });

  } catch (err) {
    return res.status(500).json({ error: "Error fetching demo logs." });
  }
});

// ---------------------------
// 5️⃣ START SERVER
// ---------------------------
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log("Server listening on port", PORT);
});
