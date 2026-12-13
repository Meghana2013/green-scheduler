const express = require("express");
const { validateWorkload } = require("../validation/workload.cjs");
const Workload = require("../models/Workload.cjs");
const { scheduleNewWorkload } = require("../engine/scheduler.cjs");

module.exports = function (io) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    try { res.json(await Workload.find().sort({ submittedAt: -1 }).lean()); }
    catch (err) { res.status(500).json({ error: "Unable to load workloads" }); }
  });

  // Create workload + schedule it
  router.post("/", async (req, res) => {
    try {
      const errors = validateWorkload(req.body);
      if (errors.length) return res.status(400).json({ errors });
      const w = new Workload({
        name: req.body.name,
        type: req.body.type,
        cpu: req.body.cpu,
        memory: req.body.memory,
        deadline: req.body.deadline || undefined,
        submittedAt: new Date(),
      });

      await w.save();
      io.emit("workload:new", w);
      const result = await scheduleNewWorkload(io, w);

      res.json({
        ok: true,
        scheduled: result.success,
        assignedCluster: result.cluster?.name || null,
        workload: w.toObject()
      });

    } catch (err) {
      console.error("schedule workload error:", err);
      res.status(500).json({ ok: false });
    }
  });

  return router;
};
