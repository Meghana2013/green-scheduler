// services/scheduler.cjs
module.exports = function createScheduler({
  ClusterModel,
  WorkloadModel,
  io,
  k8s
}) {
  // STEP A — Calculate intelligent cluster scores
  async function scoreClusters(workload) {
    const clusters = await ClusterModel.find().lean();

    return clusters.map((c) => {
      const freeCapacity = Math.max(0, 100 - c.workloads * 10); // placeholder logic
      const carbonScore = Math.floor(Math.random() * 40) + 60;  // mock carbon value
      const priorityScore = workload.priority || 1;

      const finalScore =
        freeCapacity * 0.5 +
        carbonScore * 0.3 +
        priorityScore * 0.2;

      return {
        ...c,
        freeCapacity,
        carbonScore,
        priorityScore,
        finalScore,
      };
    });
  }

  // STEP B — Pick best cluster
  async function pickBestCluster(workload) {
    const scored = await scoreClusters(workload);
    scored.sort((a, b) => b.finalScore - a.finalScore);
    return scored[0]; // highest score cluster
  }

  // STEP C — Main scheduling brain
  async function runSchedulerOnce() {
    try {
      const pendingJobs = await WorkloadModel.find({ status: "pending" });

      for (const job of pendingJobs) {
        const bestCluster = await pickBestCluster(job);

        if (!bestCluster) continue;

        await WorkloadModel.updateOne(
          { _id: job._id },
          {
            status: "running",
            cluster: bestCluster.name,
            clusterScore: bestCluster.finalScore,
          }
        );

        io.emit("workload:update", {
          id: job._id,
          status: "running",
          cluster: bestCluster.name,
        });

        // Submit to Kubernetes if available
        if (k8s && k8s.batchApi) {
          try {
            const jobManifest = {
              apiVersion: "batch/v1",
              kind: "Job",
              metadata: { name: `wl-${job._id}` },
              spec: {
                template: {
                  spec: {
                    restartPolicy: "Never",
                    containers: [
                      {
                        name: "task",
                        image: "alpine",
                        command: [
                          "echo",
                          `Running workload ${job.name}`,
                        ],
                      },
                    ],
                  },
                },
              },
            };

            await k8s.batchApi.createNamespacedJob("default", jobManifest);
            console.log("K8s job created:", job._id);
          } catch (e) {
            console.error("K8s job error:", e.message);
          }
        }
      }
    } catch (err) {
      console.error("Scheduler error:", err);
    }
  }

  // STEP D — Auto-run setup
  let interval = null;

  function startAuto() {
    console.log("Scheduler auto-run started (every 15s)");
    interval = setInterval(runSchedulerOnce, 15000);
  }

  return {
    runSchedulerOnce,
    startAuto,
    pickBestCluster,
  };
};
