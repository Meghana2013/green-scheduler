// services/k8s/k8sClient.cjs
const fs = require("fs");
const path = require("path");
const k8s = require("@kubernetes/client-node");

function createK8sClient() {
  try {
    const kc = new k8s.KubeConfig();

    // Default kubeconfig path
    const kubePath = process.env.KUBECONFIG || path.join(process.env.HOME || process.env.USERPROFILE, ".kube", "config");

    // If kubeconfig not found → disable Kubernetes cleanly
    if (!fs.existsSync(kubePath)) {
      console.warn("⚠ No kubeconfig found — Kubernetes features disabled.");
      return null;
    }

    // Load Kubernetes config safely
    kc.loadFromFile(kubePath);

    const k8sApi = kc.makeApiClient(k8s.CoreV1Api);
    const batchApi = kc.makeApiClient(k8s.BatchV1Api);

    console.log("✔ Kubernetes client initialized");
    return { k8sApi, batchApi };

  } catch (err) {
    console.error("Error initializing Kubernetes client:", err);
    return null;
  }
}

module.exports = createK8sClient;
