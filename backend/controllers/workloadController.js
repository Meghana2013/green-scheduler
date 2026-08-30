import Workload from "../models/workload.js";

// GET all workloads
export const getWorkloads = async (req, res) => {
  try {
    const workloads = await Workload.find();
    res.json(workloads);
  } catch (error) {
    res.status(500).json({ message: "Error fetching workloads" });
  }
};

// ADD workload
export const addWorkload = async (req, res) => {
  try {
    const workload = new Workload(req.body);
    await workload.save();
    res.json(workload);
  } catch (error) {
    res.status(500).json({ message: "Error adding workload" });
  }
};

// UPDATE workload status (optional)
export const updateWorkload = async (req, res) => {
  try {
    const updated = await Workload.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: "Error updating workload" });
  }
};
