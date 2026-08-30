const express = require("express");

module.exports = function (cleanupService, k8sApi) {
  const router = express.Router();

  // manual cleanup of a job/pod
  router.delete("/delete/:id", async (req, res) => {
    try {
      const jobId = req.params.id;

      // delete job
      try {
        await k8sApi.deleteNamespacedJob(jobId, "default");
      } catch (e) {}

      // delete pods that match this job
      const pods = await k8sApi.listNamespacedPod("default");
      const matched = pods.body.items.filter(p =>
        p.metadata.name.startsWith(jobId)
      );

      for (const pod of matched) {
        await k8sApi.deleteNamespacedPod(pod.metadata.name, "default");
      }

      res.json({ ok: true, deleted: matched.length });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // run cleanup manually
  router.post("/run", async (req, res) => {
    await cleanupService.cleanupOnce();
    res.json({ ok: true });
  });

  return router;
};
