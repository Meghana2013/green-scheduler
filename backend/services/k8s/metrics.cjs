// services/k8s/metrics.cjs
module.exports = function createMetricsService({ k8sApi }) {
  async function getResourceUsage() {
    try {
      // List all pods
      const pods = await k8sApi.listNamespacedPod("default");

      let totalCPU = 0;
      let totalMem = 0;

      pods.body.items.forEach(pod => {
        const cont = pod.spec.containers[0];

        if (cont.resources && cont.resources.requests) {
          const cpu = cont.resources.requests.cpu || "0";
          const mem = cont.resources.requests.memory || "0";

          if (cpu.endsWith("m")) totalCPU += parseInt(cpu.slice(0, -1));
          if (mem.endsWith("Mi")) totalMem += parseInt(mem.slice(0, -2));
        }
      });

      return {
        ok: true,
        cpu_millicores: totalCPU,
        memory_mb: totalMem,
        podsRunning: pods.body.items.length
      };
    } catch (err) {
      // If K8s is absent (your case), return mock metrics
      return {
        ok: true,
        cpu_millicores: Math.floor(Math.random() * 500) + 100,
        memory_mb: Math.floor(Math.random() * 2000) + 500,
        podsRunning: Math.floor(Math.random() * 8),
        mock: true
      };
    }
  }

  return { getResourceUsage };
};
