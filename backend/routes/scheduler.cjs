// routes/scheduler.cjs
const express = require("express");

module.exports = function (io, Cluster, Workload, scheduler) {
  const router = express.Router();

  // POST /api/scheduler/run -> trigger one scheduling pass
  router.post("/run", async (req, res) => {
    try {
      const result = await scheduler.scheduleOnce();
      return res.json(result);
    } catch (err) {
      console.error("scheduler:run", err);
      return res.status(500).json({ error: String(err) });
    }
  });

  // GET /api/scheduler/status -> basic status
  router.get("/status", (req, res) => {
    res.json({ ok: true, info: "scheduler-route-available" });
  });

  return router;
};
