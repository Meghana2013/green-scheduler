// routes/scheduler.cjs
const express = require("express");

module.exports = function (io, Cluster, Workload, scheduler) {
  const router = express.Router();

  // POST /api/scheduler/run -> trigger one scheduling pass
  router.post("/run", async (req, res) => {
    try {
      await require("../services/tenant.cjs").mutate(req,async()=>{});
      const result = await scheduler.runSchedulerOnce(req.tenantId,session=>require('../services/tenant.cjs').lockOperator(req,session),session=>require("../services/audit.cjs").committed(req,session,"workload.schedule"),()=>req.timedOut);
      return res.json(result ?? { ok: true });
    } catch (err) {
      console.error("scheduler:run", err);
      return res.status(err.status||500).json({ error: err.status?err.message:"Scheduler unavailable" });
    }
  });

  // GET /api/scheduler/status -> basic status
  router.get("/status", (req, res) => {
    res.json({ ok: true, info: "scheduler-route-available" });
  });

  return router;
};
