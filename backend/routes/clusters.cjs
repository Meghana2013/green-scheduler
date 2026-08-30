// routes/clusters.cjs
const express = require("express");
const Cluster = require("../models/cluster.cjs");

module.exports = function(io) {
  const router = express.Router();

  // GET /api/clusters
  router.get("/", async (req, res) => {
    try {
      const clusters = await Cluster.find().sort({ name: 1 }).lean();
      res.json(clusters);
    } catch (e) {
      console.error("clusters:get", e);
      res.status(500).json({ error: "failed" });
    }
  });

  // POST /api/clusters - create
  router.post("/", async (req, res) => {
    try {
      const c = await Cluster.create(req.body);
      io.emit("cluster:created", c);
      res.json(c);
    } catch (e) {
      console.error("clusters:post", e);
      res.status(500).json({ error: "failed" });
    }
  });

  // PATCH /api/clusters/:id - update
  router.patch("/:id", async (req, res) => {
    try {
      const c = await Cluster.findByIdAndUpdate(req.params.id, req.body, { new: true });
      io.emit("cluster:updated", c);
      res.json(c);
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  });

  return router;
};
