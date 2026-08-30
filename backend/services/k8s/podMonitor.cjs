// services/k8s/podMonitor.cjs

module.exports = function createPodMonitor({ k8sApi, WorkloadModel, io, interval = 10000 }) {
  
  async function checkPodStatus() {
    try {
      // get pods
      const pods = await k8sApi.listNamespacedPod("default");
      const items = pods.body.items;

      for (const pod of items) {
        const name = pod.metadata.name;
        const phase = pod.status.phase; // Running, Succeeded, Failed, Pending

        // find workload in DB
        const workload = await WorkloadModel.findOne({ id: name });

        if (!workload) continue;

        let mappedStatus = workload.status;

        if (phase === "Running") mappedStatus = "running";
        if (phase === "Succeeded") mappedStatus = "completed";
        if (phase === "Failed") mappedStatus = "failed";
        if (phase === "Pending") mappedStatus = "pending";

        if (mappedStatus !== workload.status) {
          workload.status = mappedStatus;
          await workload.save();

          io.emit("workload:update", {
            id: workload.id,
            status: mappedStatus
          });
        }
      }

    } catch (err) {
      console.error("Pod Monitor Error:", err.message);
    }
  }

  function start() {
    console.log("⏱️ Kubernetes Pod Monitor: Started (10s interval)");
    setInterval(checkPodStatus, interval);
  }

  return { start };
};
