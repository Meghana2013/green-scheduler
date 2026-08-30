// services/k8s/cleanup.cjs
module.exports = function createCleanupService({ k8sApi }) {
  async function cleanupOnce() {
    try {
      const pods = await k8sApi.listNamespacedPod("default");

      const completed = pods.body.items.filter(
        p =>
          p.status.phase === "Succeeded" ||
          p.status.phase === "Failed"
      );

      for (const pod of completed) {
        try {
          const name = pod.metadata.name;

          // delete pod
          await k8sApi.deleteNamespacedPod(name, "default");

          // delete job with same prefix
          const jobName = name.split("-").slice(0, 2).join("-"); // wl-12345-xxyy → wl-12345
          try {
            await k8sApi.deleteNamespacedJob(jobName, "default");
          } catch (e) {}

          console.log("Cleanup:", name);
        } catch (err) {
          console.error("Cleanup error:", err.message);
        }
      }
    } catch (err) {
      console.error("Cleanup run failed:", err.message);
    }
  }

  // auto-run every 5 minutes
  function start() {
    console.log("Cleanup worker running every 5 minutes");
    setInterval(cleanupOnce, 5 * 60 * 1000);
  }

  return { start, cleanupOnce };
};
