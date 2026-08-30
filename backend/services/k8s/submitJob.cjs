// services/k8s/submitJob.cjs
module.exports = function createJobSubmitter({ batchApi }) {

  async function submitWorkloadToK8s(workload) {
    try {
      const jobManifest = {
        apiVersion: "batch/v1",
        kind: "Job",
        metadata: {
          name: workload.id.toLowerCase(),
        },
        spec: {
          template: {
            spec: {
              containers: [
                {
                  name: "workload-runner",
                  image: "alpine",       // placeholder image
                  command: ["echo", `Running ${workload.name}`]
                }
              ],
              restartPolicy: "Never"
            }
          }
        }
      };

      const res = await batchApi.createNamespacedJob("default", jobManifest);
      console.log("K8s job created", res.body);

      return { ok: true, job: jobManifest };

    } catch (err) {
      console.error("K8s Job Error:", err.response?.body || err);
      return { ok: false, error: err.message };
    }
  }

  return { submitWorkloadToK8s };
};
