const express = require("express");
const { validateWorkload } = require("../validation/workload.cjs");
const Workload = require("../models/Workload.cjs");
const { scheduleNewWorkload, cancelWorkload } = require("../engine/scheduler.cjs");

module.exports = function (io) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    try { res.json(await Workload.find({tenantId:req.tenantId}).sort({ submittedAt: -1 }).lean()); }
    catch (err) { res.status(500).json({ error: "Unable to load workloads" }); }
  });

  router.post("/:id/cancel",async(req,res)=>{
    try{const job=await cancelWorkload(io,req.params.id,req.tenantId);if(!job)return res.status(404).json({error:"Workload not found"});res.json(job);}
    catch(e){res.status(e.status||500).json({error:e.status?e.message:"Cancellation failed"});}
  });
  // Create workload + schedule it
  router.post("/", async (req, res) => {
    try {
      const errors = validateWorkload(req.body);
      if (errors.length) return res.status(400).json({ errors });
      const payload = {
        tenantId:req.tenantId,
        name: req.body.name,
        type: req.body.type,
        cpu: req.body.cpu,
        memory: req.body.memory,
        deadline: req.body.deadline || undefined,
        targetCluster: req.body.cluster || undefined,
        priority: req.body.type.toLowerCase() === 'critical' ? 10 : 1,
        submittedAt: new Date(),
      };

      const w=await require("../services/entitlements.cjs").allocate(req.tenantId,"workloads",async session=>(await Workload.create([payload],{session}))[0]);
      io.emit("workload:new", w);
      const result = await scheduleNewWorkload(io, w,req.tenantId);

      res.json({
        ok: true,
        scheduled: result.success,
        assignedCluster: result.cluster?.name || null,
        workload: await Workload.findOne({_id:w._id,tenantId:req.tenantId}).lean()
      });

    } catch (err) {
      console.error("Workload submission failed");
      res.status(err.status||500).json({ok:false,error:err.status?err.message:"Submission failed"});
    }
  });

  return router;
};
