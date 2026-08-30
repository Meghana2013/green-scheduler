// services/k8s/logFetcher.cjs
module.exports = function createLogFetcher({ k8sApi }) {

  async function getLogs(jobId) {
    try {
      // find pod whose name starts with jobId
      const pods = await k8sApi.listNamespacedPod("default");
      const pod = pods.body.items.find(p => p.metadata.name.startsWith(jobId));

      if (!pod) {
        return { ok: false, logs: "No pod found for this job yet." };
      }

      const podName = pod.metadata.name;

      // fetch logs
      const logs = await k8sApi.readNamespacedPodLog(
        podName,
        "default"
      );

      return { ok: true, logs: logs.body };

    } catch (err) {
      return { ok: false, logs: err.message };
    }
  }

  return { getLogs };
};
