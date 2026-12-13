import axios from "axios";

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000").replace(/\/$/, "") + "/api";

// -------- GET CLUSTERS --------
export const getClusters = async () => {
  const res = await axios.get(`${API_BASE}/clusters`);
  return res.data;
};

// -------- GET WORKLOADS --------
export const getWorkloads = async () => {
  const res = await axios.get(`${API_BASE}/workloads`);
  return res.data;
};

// -------- CREATE WORKLOAD --------
export const createWorkload = async (workload) => {
  const res = await axios.post(`${API_BASE}/workloads`, workload);
  return res.data;
};

// -------- ANALYTICS --------
export const getAnalytics = async () => {
  const res = await axios.get(`${API_BASE}/analytics`);
  return res.data;
};

// -------- DASHBOARD STATS --------
export const getDashboardStats = async () => {
  const res = await axios.get(`${API_BASE}/dashboard/stats`);
  return res.data;
};

// -------- SETTINGS --------
export const getSettings = async () => {
  const res = await axios.get(`${API_BASE}/settings`);
  return res.data;
};

export const updateSettings = async (settings) => {
  const res = await axios.put(`${API_BASE}/settings`, settings);
  return res.data;
};
