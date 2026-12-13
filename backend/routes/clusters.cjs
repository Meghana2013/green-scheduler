// routes/clusters.cjs
const express = require("express");
const Cluster = require("../models/cluster.cjs");
const {validateCluster}=require("../validation/cluster.cjs");

module.exports = function(io) {
  const router = express.Router();

  // GET /api/clusters
  router.get("/", async (req, res) => {
    try {
      const clusters = await Cluster.find({tenantId:req.tenantId}).sort({ name: 1 }).lean();
      res.json(clusters);
    } catch (e) {
      console.error("clusters:get", e);
      res.status(500).json({ error: "failed" });
    }
  });

  // POST /api/clusters - create
  router.post("/", async (req, res) => {
    try {
      const errors=validateCluster(req.body); if(errors.length) return res.status(400).json({errors});
      const c = await require("../services/tenant.cjs").mutate(req,async session=>{await require("../services/entitlements.cjs").reserve(req.tenantId,"clusters",session);return (await Cluster.create([{...req.body,tenantId:req.tenantId,status:req.body.status||"active",workloads:0}],{session}))[0]},undefined,"cluster.create");
      io.emit("cluster:created", c);
      res.json(c);
    } catch (e) {
      res.status(e.status||500).json({error:e.status?e.message:"failed"});
    }
  });

  // PATCH /api/clusters/:id - update
  router.patch("/:id", async (req, res) => {
    try {
      const errors=validateCluster(req.body,true); if(errors.length) return res.status(400).json({errors});
      const filter={_id:req.params.id,tenantId:req.tenantId};
      if("cpuCapacity" in req.body) filter.cpuAllocated={$lte:req.body.cpuCapacity};
      if("memoryCapacity" in req.body) filter.memoryAllocated={$lte:req.body.memoryCapacity};
      const c=await require("../services/tenant.cjs").mutate(req,session=>Cluster.findOneAndUpdate(filter,{$set:req.body},{new:true,runValidators:true,session}),undefined,"cluster.update");
      if(!c) return res.status(409).json({error:"Cluster missing or capacity below allocation"});
      io.emit("cluster:updated", c);
      res.json(c);
    } catch (e) {
      res.status(e.status||500).json({ error: e.status?e.message:"failed" });
    }
  });

  return router;
};
