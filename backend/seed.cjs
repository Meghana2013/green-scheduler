// seed.cjs
// Run with: node seed.cjs
const mongoose = require("mongoose");
const axios = require("axios");
const Cluster = require("./models/cluster.cjs");
const Workload = require("./models/Workload.cjs");

require("dotenv").config();
const { databaseUrl } = require("./config/database.cjs");
const MONGO = databaseUrl();
if (process.env.ALLOW_DEV_SEED !== "true" || MONGO !== "mongodb://127.0.0.1:27017/caspian_dev") {
  throw new Error("Seeding requires explicit opt-in and local caspian_dev database");
}
const API = process.env.API_BASE || "http://localhost:5000/api";

async function run() {
  await mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true });

  // Clear existing
  await Cluster.deleteMany({});
  await Workload.deleteMany({});

  // Create clusters
  const clusters = [
    { name: "Kerala Hydro Center", location: "IN-KER", workloads: 3, energy: "Renewable 85%", carbon: 12, status: "active" },
    { name: "Rajasthan Solar Farm", location: "IN-RJ", workloads: 5, energy: "Renewable 78%", carbon: 18, status: "active" },
    { name: "Tamil Nadu Wind Park", location: "IN-TN", workloads: 2, energy: "Renewable 70%", carbon: 22, status: "active" },
    { name: "Karnataka Hybrid Grid", location: "IN-KA", workloads: 1, energy: "Renewable 50%", carbon: 45, status: "idle" },
    { name: "Jharkhand Coal Grid", location: "IN-JH", workloads: 0, energy: "Renewable 10%", carbon: 90, status: "idle" }
  ];

  const createdClusters = await Cluster.insertMany(clusters);

  // Create workloads
  const workloads = [
    { name: "PaymentService", type: "CPU", cluster: "Kerala Hydro Center", status: "running", carbonSaved: "22g" },
    { name: "ML Pipeline", type: "GPU", cluster: "Rajasthan Solar Farm", status: "running", carbonSaved: "19g" },
    { name: "Image Processor", type: "CPU", cluster: "Tamil Nadu Wind Park", status: "running", carbonSaved: "13g" },
    { name: "Notification Engine", type: "CPU", cluster: "Jharkhand Coal Grid", status: "completed", carbonSaved: "44g" },
    { name: "Recommendation AI", type: "GPU", cluster: "Kerala Hydro Center", status: "running", carbonSaved: "55g" },
    { name: "Inventory Sync", type: "CPU", cluster: "Karnataka Hybrid Grid", status: "running", carbonSaved: "31g" }
  ];

  const createdWorkloads = await Workload.insertMany(workloads);

  // Post analytics to API (so in-memory analytics is populated)
  const analytics = {
    weeklyCarbon: [
      { day: "Mon", carbon: 42, renew: 25 },
      { day: "Tue", carbon: 38, renew: 28 },
      { day: "Wed", carbon: 46, renew: 30 },
      { day: "Thu", carbon: 51, renew: 26 },
      { day: "Fri", carbon: 39, renew: 31 },
      { day: "Sat", carbon: 35, renew: 33 },
      { day: "Sun", carbon: 29, renew: 36 }
    ],
    hourly24: [
      { time: "00:00", actual: 32, forecast: 28 },
      { time: "01:00", actual: 29, forecast: 25 },
      { time: "02:00", actual: 27, forecast: 24 },
      { time: "03:00", actual: 26, forecast: 23 },
      { time: "04:00", actual: 25, forecast: 22 },
      { time: "05:00", actual: 28, forecast: 24 },
      { time: "06:00", actual: 30, forecast: 27 },
      { time: "07:00", actual: 35, forecast: 30 }
    ],
    monthlyTrend: [
      { week: "Week 1", total: 240, saved: 60 },
      { week: "Week 2", total: 230, saved: 55 },
      { week: "Week 3", total: 260, saved: 70 },
      { week: "Week 4", total: 250, saved: 68 }
    ],
    renewablePercent: 62,
    qosScore: 93,
    thisWeek: "240g",
    weekDelta: "-12%"
  };

  try {
    // try to POST to running backend. If backend isn't running yet, just finish DB seeding.
    await axios.post(`${API}/analytics`, analytics);
    console.log("Analytics posted to API");
  } catch (e) {
    console.warn("Could not post analytics to API (is backend running?). Analytics will still be present in DB seeding stage.");
  }

  console.log("Database seeded successfully!");
  process.exit(0);
}

run().catch(err => {
  console.error("Seed error:", err);
  process.exit(1);
});
