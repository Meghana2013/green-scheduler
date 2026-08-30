import Cluster from "../models/cluster.js";

// GET all clusters
export const getClusters = async (req, res) => {
  try {
    const clusters = await Cluster.find();
    res.json(clusters);
  } catch (error) {
    res.status(500).json({ message: "Error fetching clusters" });
  }
};

// ADD new cluster
export const addCluster = async (req, res) => {
  try {
    const cluster = new Cluster(req.body);
    await cluster.save();
    res.json(cluster);
  } catch (error) {
    res.status(500).json({ message: "Error adding cluster" });
  }
};
