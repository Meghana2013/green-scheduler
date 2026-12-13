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
    try{const job=await cancelWorkload(io,req.params.id,req.tenantId,session=>require('../services/tenant.cjs').lockOperator(req,session),session=>require("../services/audit.cjs").committed(req,session,"workload.cancel"));if(!job)return res.status(404).json({error:"Workload not found"});res.json(job);}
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

      const key=req.get("idempotency-key");
      if(key!==undefined&&!/^[a-zA-Z0-9_-]{16,128}$/.test(key))return res.status(400).json({error:"Invalid idempotency key"});
      const E=require("../services/entitlements.cjs"),m=require("mongoose"),S=require("../models/Subscription.cjs");
      const digest=require("node:crypto").createHash("sha256").update(JSON.stringify({...payload,submittedAt:undefined})).digest("hex");
      const w=await m.connection.transaction(async session=>{
        await require("../services/tenant.cjs").lockOperator(req,session);
        if(key){
          await S.findOneAndUpdate({tenantId:req.tenantId},{$inc:{version:1}},{session});
          const prior=await Workload.findOne({tenantId:req.tenantId,idempotencyKey:key}).select("+requestDigest").session(session);
          if(prior){if(prior.requestDigest!==digest)throw Object.assign(Error("Idempotency key conflict"),{status:409});return prior;}
        }
        await E.reserve(req.tenantId,"workloads",session);
        const created=(await Workload.create([{...payload,...(key?{idempotencyKey:key,requestDigest:digest}:{})}],{session}))[0];await require("../services/audit.cjs").committed(req,session,"workload.submit");return created;
      });
      io.emit("workload:new", w);
      const result = await scheduleNewWorkload(io, w,req.tenantId,session=>require('../services/tenant.cjs').lockOperator(req,session),session=>require("../services/audit.cjs").committed(req,session,"workload.schedule"));

      res.json({
        ok: true,
        scheduled: (await Workload.exists({_id:w._id,tenantId:req.tenantId,status:'scheduled'}))!==null,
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
