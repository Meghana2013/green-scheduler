const express = require("express");
const { validateWorkload } = require("../validation/workload.cjs");
const Workload = require("../models/Workload.cjs");
const { scheduleNewWorkload, cancelWorkload } = require("../engine/scheduler.cjs");

module.exports = function (io) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    try { res.json(await Workload.find().sort({ submittedAt: -1 }).lean()); }
    catch (err) { res.status(500).json({ error: "Unable to load workloads" }); }
  });

  router.post("/:id/cancel",async(req,res)=>{
    try{const job=await cancelWorkload(io,req.params.id);if(!job)return res.status(404).json({error:"Workload not found"});res.json(job);}
    catch(e){res.status(e.status||500).json({error:e.status?e.message:"Cancellation failed"});}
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
        targetCluster: req.body.cluster || undefined,
        priority: req.body.type.toLowerCase() === 'critical' ? 10 : 1,
        submittedAt: new Date(),
      });

      await w.save();
      io.emit("workload:new", w);
      const result = await scheduleNewWorkload(io, w);

      res.json({
        ok: true,
        scheduled: result.success,
        assignedCluster: result.cluster?.name || null,
        workload: await Workload.findById(w._id).lean()
      });

    } catch (err) {
      console.error("schedule workload error:", err);
      res.status(500).json({ ok: false });
    }
  });

  return router;
};
