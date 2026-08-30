const express = require("express");

module.exports = function (jobSubmitter) {
  const router = express.Router();

  router.post("/submit", async (req, res) => {
    try {
      const { workload } = req.body;

      if (!workload) return res.status(400).json({ error: "No workload provided" });

      const out = await jobSubmitter.submitWorkloadToK8s(workload);

      res.json(out);

    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
