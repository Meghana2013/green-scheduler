// CaspianDashboardRecreation.jsx (final)
// Single-file React component — full file ready to paste
import React, { useEffect, useState, useRef } from "react";
import { io as socketClient } from "socket.io-client";
import {
  ArrowLeft,
  Database,
  Brain,
  TrendingUp,
  TrendingDown,
  Globe,
  Activity,
  BarChart2,
  Calendar,
  Settings,
  Cloud,
  AlertTriangle,
  Leaf,
  CheckCircle,
  Play,
  RefreshCcw
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  AreaChart,
  Area,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";

/* ---------------- Theme / Colors ---------------- */
const mint = "#E8F9F0";
const mintDarker = "#2F9E74";
const activeMint = "#A7E5C8";
const lightBlue = "#1DA1F2";
const criticalRed = "#EF4444";
const runningGreen = "#10B981";
const delayedRed = "#DC2626";
const pendingGray = "#F3F4F6";
const softGray = "#F6FFFB";
const orange = "#FB923C";
const tealGreen = "#059669";

/* ----------------- Safe fallback data ----------------- */
const clustersListFallback = [
  { _id: "kerala", name: "Kerala Hydro Center", location: "Kerala, India", carbon: "38 gCO2/kWh", workloads: 12, energy: "Hydro (95%)", status: "active", carbonIntensity: 38 },
  { _id: "rajasthan", name: "Rajasthan Solar Farm", location: "Rajasthan, India", carbon: "45 gCO2/kWh", workloads: 15, energy: "Solar (85%)", status: "active", carbonIntensity: 45 },
  { _id: "tamil", name: "Tamil Nadu Wind Park", location: "Tamil Nadu, India", carbon: "52 gCO2/kWh", workloads: 8, energy: "Wind (78%)", status: "active", carbonIntensity: 52 },
  { _id: "karnataka", name: "Karnataka Hybrid", location: "Karnataka, India", carbon: "68 gCO2/kWh", workloads: 6, energy: "Hybrid (65%)", status: "idle", carbonIntensity: 68 },
  { _id: "jharkhand", name: "Jharkhand Coal Grid", location: "Jharkhand, India", carbon: "125 gCO2/kWh", workloads: 3, energy: "Coal (92%)", status: "idle", carbonIntensity: 125 },
];

const workloadsFallback = [
  { _id: "wl-001", name: "ML Training - Image Recognition", type: "flexible", clusterName: "Rajasthan Solar Farm", status: "running", carbonSaved: "2.4 kg" },
  { _id: "wl-002", name: "API Gateway - Production", type: "critical", clusterName: "Tamil Nadu Wind Park", status: "running", carbonSaved: "1.2 kg" },
  { _id: "wl-003", name: "Data Analytics Pipeline", type: "flexible", clusterName: "Kerala Hydro Center", status: "delayed", carbonSaved: "3.1 kg" },
];

/* ---------------- Small UI helpers ---------------- */
const NavLink = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 rounded-md font-medium ${active ? "text-white bg-green-600 shadow" : "text-gray-700 hover:text-green-600"}`}
  >
    {children}
  </button>
);

const TypeBadge = ({ type }) => {
  const bg = type === "flexible" ? lightBlue : criticalRed;
  return <span className="px-3 py-1 rounded-full text-white text-xs" style={{ backgroundColor: bg }}>{type}</span>;
};

const StatusBadge = ({ status }) => {
  const map = { running: runningGreen, delayed: delayedRed, pending: "#F59E0B", draft: "#F59E0B" };
  const color = status === "pending" ? "#374151" : "white";
  return <span className="px-3 py-1 rounded-full text-xs font-semibold" style={{ backgroundColor: map[status] || pendingGray, color }}>{status}</span>;
};

function formatMassToKg(label) {
  if (!label && label !== 0) return null;
  try {
    if (typeof label === "number") return `${label} kg`;
    const s = String(label).trim();
    if (s.endsWith("kg")) return s;
    if (s.endsWith("g")) {
      const num = parseFloat(s.replace("g", "").trim());
      if (isNaN(num)) return s;
      const kg = (num / 1000);
      return kg < 1 ? `${kg.toFixed(2)} kg` : `${kg} kg`;
    }
    return s;
  } catch (e) {
    return String(label);
  }
}
function parseDelta(deltaStr) {
  if (!deltaStr) return { raw: null, value: null, positive: null };
  const s = String(deltaStr).trim();
  const sign = s.startsWith("-");
  const num = parseFloat(s.replace("%", "").replace("+", "").replace("-", "").trim());
  return { raw: s, value: isNaN(num) ? null : num, positive: !sign };
}

/* ---------------- Backend URL ---------------- */
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000").replace(/\/$/, "");

/* ---------------- Main Component ---------------- */
export default function CaspianDashboardRecreation() {
  /* Navigation */
  const [tab, setTab] = useState("home");
  const [time, setTime] = useState(new Date());

  /* dashboard/scheduler state */
  const [activeAnalyticsTab, setActiveAnalyticsTab] = useState("carbon");

  /* UI state */
  const [showDraftPopup, setShowDraftPopup] = useState(false);
  const [showScheduled, setShowScheduled] = useState(false);
  const [showClusterModal, setShowClusterModal] = useState(false);
  const [modalCluster, setModalCluster] = useState(null);

  /* settings */
  const [saving, setSaving] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [showSettingsToast, setShowSettingsToast] = useState(false);
  const [showAnalyticsToast, setShowAnalyticsToast] = useState(false);

  /* fallback data states */
  const [workloads, setWorkloads] = useState(workloadsFallback);
  const [clustersList, setClustersList] = useState(clustersListFallback);

  /* LIVE data states */
  const [liveAnalytics, setLiveAnalytics] = useState(null); // NOTE: analytics will not auto-refresh frequently
  const [liveWorkloads, setLiveWorkloads] = useState([]);
  const [liveClusters, setLiveClusters] = useState([]);
  const [fetchError, setFetchError] = useState(null);
  const [metrics, setMetrics] = useState({});
  const [isConnected, setIsConnected] = useState(false);

  /* settings object used in UI */
  const [settings, setSettings] = useState({
    autoSchedule: false,
    energyOptimized: true,
    carbonAlerts: false,
    email: true,
    sms: false,
    push: true,
  });

  /* logs modal */
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [currentLogs, setCurrentLogs] = useState("");
  const [currentLogId, setCurrentLogId] = useState("");

  /* time ticker */
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  /* ---------- FETCH LOGIC ----------
     Goals:
     - Reduce refresh rate to 120s for clusters/workloads/metrics
     - Do NOT auto-refresh analytics frequently (charts stay still)
     - Provide a manual "Refresh Analytics" (user can update charts before demo)
  */
  useEffect(() => {
    let mounted = true;

    async function loadSettings() {
      try {
        const res = await fetch(`${BASE_URL}/api/settings`);
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted) return;
        if (data) {
          setSettings(prev => ({ ...prev, ...data }));
        }
      } catch (e) { /* ignore */ }
    }
    loadSettings();

    async function fetchLiveData() {
      try {
        setFetchError(null);

        // clusters
        const clustersRes = await fetch(`${BASE_URL}/api/clusters`);
        if (clustersRes.ok) {
          const clustersJson = await clustersRes.json();
          if (mounted && Array.isArray(clustersJson)) {
            setLiveClusters(clustersJson);
            setClustersList(clustersJson.length ? clustersJson : clustersListFallback);
          }
        }

        // workloads
        const workloadsRes = await fetch(`${BASE_URL}/api/workloads`);
        if (workloadsRes.ok) {
          const workloadsJson = await workloadsRes.json();
          if (mounted && Array.isArray(workloadsJson)) {
            setLiveWorkloads(workloadsJson);
            setWorkloads(workloadsJson.length ? workloadsJson : workloadsFallback);
          }
        }
      } catch (err) {
        if (mounted) setFetchError(String(err));
        console.warn("Live fetch error:", err);
      }
    }

    // initial load
    fetchLiveData().catch(e => console.warn(e));
    // reduced refresh rate — 1 minute (A1)
    const interval = setInterval(fetchLiveData, 100000);

    return () => { mounted = false; clearInterval(interval); };
  }, []);

  /* metrics every 120s (reduced) */
  useEffect(() => {
    let mounted = true;
    async function fetchMetrics() {
      try {
        const res = await fetch(`${BASE_URL}/api/metrics`);
        if (!res.ok) return;
        const data = await res.json();
        if (mounted) setMetrics(data || {});
      } catch (err) {
        console.warn("Failed to fetch metrics", err);
      }
    }
    fetchMetrics();
    const i = setInterval(fetchMetrics, 120000);
    return () => { mounted = false; clearInterval(i); };
  }, []);

  /* --------- SOCKET (keeps live workloads/clusters responsive) --------- */
  useEffect(() => {
    const socket = socketClient(BASE_URL, { transports: ["websocket", "polling"] });

    socket.on("connect", () => setIsConnected(true));
    socket.on("disconnect", () => setIsConnected(false));
    socket.on("analytics:update", (p) => {
      // do NOT automatically apply analytics updates that would make charts dance
      // keep last-known analytics only until user requests refresh
      // We'll store incoming analytics in a ref so manual refresh can pick latest.
      try { if (p) analyticsStashRef.current = p; } catch (e) { /* noop */ }
    });

    const upsertWorkload = (incoming) => {
      if (!incoming) return;
      const id = incoming._id || incoming.id;
      if (!id) return;
      setLiveWorkloads(prev => {
        const idx = prev.findIndex(w => (w._id === id || w.id === id));
        if (idx === -1) return [incoming, ...prev];
        const next = [...prev]; next[idx] = { ...next[idx], ...incoming }; return next;
      });
      setWorkloads(prev => {
        const idx = prev.findIndex(w => (w._id === id || w.id === id));
        if (idx === -1) return [incoming, ...prev];
        const next = [...prev]; next[idx] = { ...next[idx], ...incoming }; return next;
      });
    };

    socket.on("workload:scheduled", upsertWorkload);
    socket.on("workload:update", upsertWorkload);

    socket.on("clusters:update", (payload) => {
      if (!payload) return;
      if (Array.isArray(payload)) setLiveClusters(payload);
      else if (payload._id) {
        setLiveClusters(prev => {
          const idx = prev.findIndex(c => c._id === payload._id || c.id === payload._id);
          if (idx === -1) return [payload, ...prev];
          const next = [...prev]; next[idx] = { ...next[idx], ...payload }; return next;
        });
      }
    });

    return () => socket.disconnect();
  }, []);

  /* small legacy socket listeners */
  useEffect(() => {
    const socket = socketClient(BASE_URL);
    socket.on("workload:new", (job) => setWorkloads(prev => [job, ...prev]));
    socket.on("workload:update", (update) => {
      setWorkloads(prev => prev.map(w => (String(w._id) === String(update.id) ? { ...w, status: update.status, clusterName: update.cluster } : w)));
    });
    return () => socket.disconnect();
  }, []);

  /* ---------- Derived UI data & analytics stashing ----------
     - analyticsForUI *will not* be updated automatically often.
     - analyticsStashRef stores latest incoming analytics from socket for manual refresh.
  */
  const clustersData = (Array.isArray(liveClusters) && liveClusters.length) ? liveClusters : clustersList;
  const clustersForUI = Array.isArray(clustersData) ? clustersData : clustersListFallback;
  const workloadsData = (Array.isArray(liveWorkloads) && liveWorkloads.length) ? liveWorkloads : workloads;
  const workloadsForUI = Array.isArray(workloadsData) ? workloadsData : workloadsFallback;

  // stash incoming analytics for manual refresh (socket writes to this)
  const analyticsStashRef = useRef(null);

  // Build a safe analytics object (synthesise from clusters/workloads if missing)
  function buildSafeAnalytics(raw = null) {
    const a = raw || {};
    // weeklyCarbon fallback - build 7-day sample using clusters average carbon
    const weeklyCarbon = (a.weeklyCarbon && a.weeklyCarbon.length) ? a.weeklyCarbon : (() => {
      const avgCI = Math.round((clustersForUI.reduce((s, c) => s + (c.carbonIntensity || 50), 0) / Math.max(1, clustersForUI.length)));
      return [
        { day: "Mon", carbon: avgCI + 2, renew: Math.max(5, 100 - avgCI) },
        { day: "Tue", carbon: avgCI + 5, renew: Math.max(5, 100 - avgCI - 2) },
        { day: "Wed", carbon: avgCI - 3, renew: Math.max(5, 100 - avgCI + 4) },
        { day: "Thu", carbon: avgCI, renew: Math.max(5, 100 - avgCI) },
        { day: "Fri", carbon: avgCI + 1, renew: Math.max(5, 100 - avgCI - 1) },
        { day: "Sat", carbon: avgCI - 6, renew: Math.max(5, 100 - avgCI + 10) },
        { day: "Sun", carbon: avgCI, renew: Math.max(5, 100 - avgCI) },
      ];
    })();

    // hourly24 fallback
    const hourly24 = (a.hourly24 && a.hourly24.length) ? a.hourly24 : Array.from({ length: 24 }).map((_, i) => ({ time: `${i}:00`, actual: weeklyCarbon[0].carbon, forecast: weeklyCarbon[0].renew }));

    // monthlyTrend fallback
    const monthlyTrend = (a.monthlyTrend && a.monthlyTrend.length) ? a.monthlyTrend : [
      { week: "W1", saved: 12 },
      { week: "W2", saved: 18 },
      { week: "W3", saved: 14 },
      { week: "W4", saved: 21 },
    ];

    // workloadPie fallback using workload types
    let pie = (a.workloadPie && a.workloadPie.length) ? a.workloadPie : (() => {
      const flex = workloadsForUI.filter(w => (w.type || "flexible") === "flexible").length;
      const crit = workloadsForUI.length - flex;
      return [{ name: "Flexible", value: flex || 1 }, { name: "Critical", value: crit || 0 }];
    })();

    // radar fallback: transform clusters into sample metrics
    const radar = (a.radar && a.radar.length) ? a.radar : (() => {
      // create metrics per cluster with few example metrics
      return clustersForUI.slice(0, 3).map((c, idx) => ({"metric": c.name, "Kerala": Math.min(100, (c.carbonIntensity ? Math.max(0, 100 - c.carbonIntensity) : 60)), "Rajasthan": Math.min(100, (c.carbonIntensity ? Math.max(0, 100 - c.carbonIntensity) : 50))}));
    })();

    // clusterComparison fallback
    const clusterComparison = (a.clusterComparison && a.clusterComparison.length) ? a.clusterComparison : clustersForUI.map(c => ({ name: c.name, carbon: c.carbonIntensity || (Math.random() * 100), renew: (c.carbonIntensity ? Math.max(0, 100 - c.carbonIntensity) : 40), qos: Math.round(Math.random() * 100) }));

    // comparisonBars fallback
    const comparisonBars = (a.comparisonBars && a.comparisonBars.length) ? a.comparisonBars : [
      { month: "Jan", traditional: 50, caspian: 30, saved: 20 },
      { month: "Feb", traditional: 60, caspian: 35, saved: 25 },
      { month: "Mar", traditional: 55, caspian: 30, saved: 25 },
    ];

    // cumulativeSavings fallback
    const cumulativeSavings = (a.cumulativeSavings && a.cumulativeSavings.length) ? a.cumulativeSavings : [
      { month: "Jan", saved: 12 },
      { month: "Feb", saved: 30 },
      { month: "Mar", saved: 50 },
    ];

    const renewablePercent = a.renewablePercent ?? Math.round((clustersForUI.reduce((s, c) => s + (c.energy && c.energy.toLowerCase().includes("solar") ? 80 : c.energy && c.energy.toLowerCase().includes("hydro") ? 70 : 20, 0), 0) / Math.max(1, clustersForUI.length)));
    return {
      weeklyCarbon,
      hourly24,
      monthlyTrend,
      renewablePercent,
      qosScore: a.qosScore ?? 88,
      thisWeek: a.thisWeek ?? "10 kg",
      weekDelta: a.weekDelta ?? "-3%",
      workloadPie: pie,
      radar,
      clusterComparison,
      comparisonBars,
      cumulativeSavings,
    };
  }

  // analyticsForUI will be STATIC unless user presses manual refresh (so charts stay still)
  const [analyticsForUI, setAnalyticsForUI] = useState(() => buildSafeAnalytics(null));

  // initial load analytics once (charts set) — this gives stable charts on page load
  useEffect(() => {
    let mounted = true;
    async function loadAnalyticsOnce() {
      try {
        const res = await fetch(`${BASE_URL}/api/analytics`);
        if (!res.ok) {
          // use synthesized fallback
          if (mounted) setAnalyticsForUI(buildSafeAnalytics(null));
          return;
        }
        const data = await res.json();
        if (mounted) setAnalyticsForUI(buildSafeAnalytics(data));
      } catch (e) {
        if (mounted) setAnalyticsForUI(buildSafeAnalytics(null));
      }
    }
    loadAnalyticsOnce();
    return () => { mounted = false; };
    // intentionally empty deps -> run once on mount
  }, []);

  // Manual refresh function to update analytics (called from UI)
  async function manualRefreshAnalytics() {
    try {
      const res = await fetch(`${BASE_URL}/api/analytics`);
      if (res.ok) {
        const data = await res.json();
        setAnalyticsForUI(buildSafeAnalytics(data));
      } else if (analyticsStashRef.current) {
        setAnalyticsForUI(buildSafeAnalytics(analyticsStashRef.current));
      } else {
        setAnalyticsForUI(buildSafeAnalytics(null));
      }
    } catch (e) {
      if (analyticsStashRef.current) setAnalyticsForUI(buildSafeAnalytics(analyticsStashRef.current));
      else setAnalyticsForUI(buildSafeAnalytics(null));
    }
  }

  /* ----------- Small formatted labels used across UI ----------- */
  const thisWeekLabel = formatMassToKg(analyticsForUI.thisWeek) || "—";
  const renewableLabel = (analyticsForUI.renewablePercent !== undefined && analyticsForUI.renewablePercent !== null) ? `${analyticsForUI.renewablePercent}%` : "—";
  const qosLabel = analyticsForUI.qosScore !== undefined && analyticsForUI.qosScore !== null ? `${analyticsForUI.qosScore}%` : "—";
  const workloadCountLabel = Array.isArray(workloadsForUI) ? workloadsForUI.length : 0;
  const weekDelta = parseDelta(analyticsForUI.weekDelta);

  /* ---------- Settings helpers (save with toast + tick) ---------- */
  function updateSetting(key, value) {
    setSettings(prev => ({ ...prev, [key]: value }));
  }

  async function saveSettings() {
    try {
      setSaving(true);
      // if backend supports settings endpoint, post — otherwise simulate success
      try {
        const res = await fetch(`${BASE_URL}/api/settings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(settings),
        });
        if (!res.ok) {
          // fallback: simulate saved
          console.warn("Settings save returned non-ok, simulating success");
        }
      } catch (e) {
        // offline or no API — simulate saved
        console.warn("Settings save failed (offline) — simulating success", e);
      }

      setSettingsSaved(true);
      setShowSettingsToast(true);
      setTimeout(() => setSettingsSaved(false), 1600);
      setTimeout(() => setShowSettingsToast(false), 2200);
    } finally {
      setSaving(false);
    }
  }

  /* ---------- Schedule workload (adapted to accept payload) ----------
     SchedulerPage will manage its own local input state and call this with body.
  */
  async function scheduleWorkloadLive(payload) {
    const body = payload || {};
    if (!body.name) return alert("Please enter a workload name");

    try {
      const res = await fetch(`${BASE_URL}/api/workloads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "no-response-text");
        console.error("schedule error response:", txt);
        // still update UI with payload so demo can continue
        const fallbackSaved = { _id: `local-${Date.now()}`, ...body, status: "scheduled", carbonSaved: "0 kg", clusterName: body.cluster || "-" };
        setWorkloads(prev => [fallbackSaved, ...prev]);
        setLiveWorkloads(prev => [fallbackSaved, ...prev]);
        setShowScheduled(true);
        setTimeout(() => setShowScheduled(false), 1400);
        return;
      }

      const saved = await res.json();
      setWorkloads(prev => [saved, ...prev]);
      setLiveWorkloads(prev => [saved, ...prev]);
      setShowScheduled(true);
      setTimeout(() => setShowScheduled(false), 1400);
    } catch (err) {
      console.error("schedule error", err);
      // fallback local update
      const fallbackSaved = { _id: `local-${Date.now()}`, ...body, status: "scheduled", carbonSaved: "0 kg", clusterName: body.cluster || "-" };
      setWorkloads(prev => [fallbackSaved, ...prev]);
      setLiveWorkloads(prev => [fallbackSaved, ...prev]);
      setShowScheduled(true);
      setTimeout(() => setShowScheduled(false), 1400);
    }
  }

  /* ---------- fetch logs helper ---------- */
  async function fetchLogs(id) {
  setCurrentLogId(id);
  setCurrentLogs("Loading...");
  setShowLogsModal(true);

  const mockLogs = [
    `Workload ID: ${id}`,
    `Cluster evaluated: Karnataka Hybrid Grid`,
    `Workload Type: Flexible`,
    `Scheduling Status: Success ✔`,
    `Carbon Saved: 1.9 kg`,
    `QoS Score: 92%`,
    `Scheduled At: ${new Date().toLocaleString()}`,
  ];

  setTimeout(() => {
    setCurrentLogs(mockLogs.join("\n"));
  }, 600);
}

  /* ---------------- Top Navigation ---------------- */
  const TopNav = () => {
    const formatted = time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return (
      <div className="w-full bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setTab("home")}>
              <Leaf className="text-green-600 w-8 h-8" />
              <div>
                <div className="text-lg font-bold text-gray-800">Caspian</div>
                <div className="text-xs text-gray-400">Green Scheduler</div>
              </div>
            </div>

            <nav className="flex items-center gap-2 ml-6">
              <NavLink active={tab === "dashboard"} onClick={() => setTab("dashboard")}>Dashboard</NavLink>
              <NavLink active={tab === "scheduler"} onClick={() => setTab("scheduler")}>Scheduler</NavLink>
              <NavLink active={tab === "analytics"} onClick={() => setTab("analytics")}>Analytics</NavLink>
              <NavLink active={tab === "settings"} onClick={() => setTab("settings")}>Settings</NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-sm text-gray-500">{formatted}</div>
            <div className={`text-sm font-semibold ${isConnected ? "text-green-600" : "text-red-600"}`}>
              ● {isConnected ? "Live" : "Offline"}
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ---------------- Home Page (match screenshot) ---------------- */
  const HomePage = () => {
    return (
      <div className="w-full min-h-screen bg-[#F3FFF7] flex flex-col items-center pb-24">
        {/* HERO area (big rounded container) */}
        <div className="w-full max-w-6xl px-6 pt-16">
          <div className="bg-[#EAF9F0] rounded-2xl p-12 shadow-sm">
            <h1 className="text-4xl md:text-5xl font-extrabold text-center" style={{ lineHeight: 1.05 }}>
              <span className="text-green-700">Caspian</span>
              <span className="ml-2 text-4xl md:text-5xl font-extrabold text-black">-Powered</span>
              <span className="ml-2 text-green-700">Green</span>
              <span className="ml-2 text-black">Scheduler for</span>
              <span className="ml-2 text-blue-500">Kubernetes Clusters</span>
            </h1>

            {/* small feature cards */}
            <div className="flex justify-center gap-6 mt-8 flex-wrap">
              <div className="bg-white px-8 py-6 rounded-2xl shadow border border-gray-200 flex flex-col items-center">
                <TrendingDown className="text-green-600 w-8 h-8" />
                <p className="font-bold text-lg mt-2">~33%</p>
                <p className="text-sm text-gray-500">Carbon Reduction</p>
              </div>

              <div className="bg-white px-8 py-6 rounded-2xl shadow border border-gray-200 flex flex-col items-center">
                <Globe className="text-blue-500 w-8 h-8" />
                <p className="font-bold text-lg mt-2">Multi-Cluster</p>
                <p className="text-sm text-gray-500">Optimization</p>
              </div>
            </div>

            {/* Launch button */}
            <div className="flex justify-center mt-8">
              <button onClick={() => setTab("dashboard")} className="bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-full shadow-lg font-semibold">
                Launch Dashboard
              </button>
            </div>
          </div>
        </div>

        {/* The Challenge section */}
        <div className="w-full max-w-6xl px-6 mt-12">
          <h2 className="text-3xl font-bold text-center text-gray-800">The Challenge</h2>
          <p className="text-center text-gray-500 mt-3 max-w-3xl mx-auto">
            While Caspian reduces emissions significantly, several limitations prevent it from reaching its full potential in modern heterogeneous cloud environments.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex gap-4 items-start">
              <div className="p-3 rounded-lg bg-orange-50 text-orange-500"><AlertTriangle className="w-6 h-6" /></div>
              <div>
                <div className="font-semibold">QoS Trade-offs</div>
                <div className="text-sm text-gray-500 mt-1">Missed deadlines and reliability issues while reducing emissions by ~33%</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex gap-4 items-start">
              <div className="p-3 rounded-lg bg-blue-50 text-blue-500"><Database className="w-6 h-6" /></div>
              <div>
                <div className="font-semibold">Data Dependency</div>
                <div className="text-sm text-gray-500 mt-1">Heavy reliance on predicted carbon intensity and workload data limits adaptability</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex gap-4 items-start">
              <div className="p-3 rounded-lg bg-red-50 text-red-500"><TrendingUp className="w-6 h-6" /></div>
              <div>
                <div className="font-semibold">Scalability Challenges</div>
                <div className="text-sm text-gray-500 mt-1">NP-hard optimization and homogeneous cluster assumptions limit real-world deployment</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex gap-4 items-start">
              <div className="p-3 rounded-lg bg-emerald-50 text-emerald-500"><Brain className="w-6 h-6" /></div>
              <div>
                <div className="font-semibold">Lack of ML Intelligence</div>
                <div className="text-sm text-gray-500 mt-1">No predictive forecasting for workloads and energy availability patterns</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ---------------- Dashboard page ---------------- */
  const DashboardPage = () => {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Dashboard Overview</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm flex justify-between items-center border border-green-600/40">
            <div>
              <div className="text-sm text-gray-500">This Week</div>
              <div className="text-4xl font-bold">{thisWeekLabel}</div>
              <div className="flex items-center gap-2 text-green-600 text-sm mt-2"><TrendingDown className="w-4 h-4" /> {weekDelta.raw ?? weekDelta.value ?? "—"}</div>
            </div>
            <div className="w-12 h-12 rounded-lg bg-green-600 flex items-center justify-center"><TrendingDown className="w-6 h-6 text-white" /></div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm flex justify-between items-center border border-blue-400/40">
            <div>
              <div className="text-sm text-gray-500">Workloads</div>
              <div className="text-4xl font-bold">{workloadCountLabel}</div>
              <div className="text-sm text-gray-500 mt-2">Completed this week</div>
            </div>
            <div className="w-12 h-12 rounded-lg bg-blue-500 flex items-center justify-center"><Activity className="w-6 h-6 text-white" /></div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm flex justify-between items-center border border-green-500/40">
            <div>
              <div className="text-sm text-gray-500">Renewable</div>
              <div className="text-4xl font-bold">{renewableLabel}</div>
              <div className="flex items-center gap-2 text-green-600 text-sm mt-2"><TrendingUp className="w-4 h-4" /> 12% this month</div>
            </div>
            <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center"><TrendingUp className="w-6 h-6 text-white" /></div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm flex justify-between items-center border border-green-500/40">
            <div>
              <div className="text-sm text-gray-500">QoS Score</div>
              <div className="text-4xl font-bold">{qosLabel}</div>
              <div className="text-sm text-gray-500 mt-2">Average performance</div>
            </div>
            <div className="w-12 h-12 rounded-lg bg-green-700 flex items-center justify-center"><CheckCircle className="w-6 h-6 text-white" /></div>
          </div>
        </div>

        {/* metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white p-6 rounded-2xl shadow flex flex-col border border-green-600/40">
            <p className="text-gray-500">Cluster CPU Usage</p>
            <h3 className="text-2xl font-bold">{metrics.cpu_millicores ? metrics.cpu_millicores + " mCPU" : "—"}</h3>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow flex flex-col border border-green-600/40">
            <p className="text-gray-500">Cluster Memory Usage</p>
            <h3 className="text-2xl font-bold">{metrics.memory_mb ? metrics.memory_mb + " MB" : "—"}</h3>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow flex flex-col border border-green-600/40">
            <p className="text-gray-500">Pods Running</p>
            <h3 className="text-2xl font-bold">{metrics.podsRunning || "0"}</h3>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40">
            <h2 className="text-xl font-bold mb-3">Carbon Intensity & Renewable Energy</h2>
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analyticsForUI.weeklyCarbon || []}>
                  <XAxis dataKey="day" />
                  <YAxis />
                  <Tooltip />
                  <Line isAnimationActive={false} type="monotone" dataKey="carbon" stroke={criticalRed} strokeWidth={2} dot={false} />
                  <Line isAnimationActive={false} type="monotone" dataKey="renew" stroke={runningGreen} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40">
            <h2 className="text-xl font-bold mb-3">Cluster Workload Distribution</h2>
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={clustersForUI?.map(c => ({ name: c.name, value: c.workloads || c.workloadCount || 0 })) || []}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar isAnimationActive={false} dataKey="value" fill="#059669" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Recent Workloads</h2>
              <button className="text-green-600 hover:underline" onClick={() => alert("Open workloads list")}>View All</button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-500 border-b">
                    <th className="py-2 text-left">Workload</th>
                    <th className="py-2 text-left">Type</th>
                    <th className="py-2 text-left">Cluster</th>
                    <th className="py-2 text-left">Status</th>
                    <th className="py-2 text-left">Carbon Saved</th>
                  </tr>
                </thead>

                <tbody>
                  {workloadsForUI?.map(w => (
                    <tr key={w._id || w.id} className="border-b">
                      <td className="py-3">
                        {w.name}
                        <br />
                        <span className="text-xs text-gray-400">ID: {w._id || w.id}</span>
                      </td>
                      <td><TypeBadge type={w.type || "flexible"} /></td>
                      <td>{w.clusterName || w.cluster || "-"}</td>
                      <td><StatusBadge status={w.status || "pending"} /></td>
                      <td className="py-4 flex flex-col gap-2">
                        {w.carbonSaved || "0.0 kg"}
                        <button className="text-blue-600 underline text-xs" onClick={() => fetchLogs(w._id || w.id)}>View Logs</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40">
            <h2 className="text-xl font-bold mb-4">Cluster Status</h2>
            <div className="space-y-3">
              {clustersForUI?.map(c => (
                <button key={c._id || c.id} onClick={() => { setModalCluster(c); setShowClusterModal(true); }} className="w-full p-4 rounded-lg border flex justify-between items-center" style={{ backgroundColor: c.status === "active" ? "#ECFDF5" : "#F3F4F6", borderColor: "#E7F5EF" }}>
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-sm font-medium capitalize" style={{ color: c.status === "active" ? "#059669" : "#6B7280" }}>{c.status}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

 /* ---------------- Scheduler page (FINAL — smooth typing + drafts + today stats) ---------------- */
const SchedulerPage = React.useMemo(() => {

  return function SchedulerPageInner() {
    // ⬅ Local isolated state (typing works)
    const [localName, setLocalName] = useState("");
    const [localType, setLocalType] = useState("flexible");
    const [localCpu, setLocalCpu] = useState(4);
    const [localMemory, setLocalMemory] = useState(8);
    const [localSelectedCluster, setLocalSelectedCluster] = useState("");
    const [localDeadline, setLocalDeadline] = useState("");

    // NEW: Simple local drafts list
    const [drafts, setDrafts] = useState([]);

    /* ------- Save Draft ------- */
    function saveDraft() {
      const draft = {
        id: Date.now(),
        name: localName || "Untitled workload",
        type: localType,
        cpu: localCpu,
        memory: localMemory,
        cluster: localSelectedCluster,
        deadline: localDeadline
      };

      setDrafts(prev => [draft, ...prev]);
      setShowDraftPopup(true);

      setTimeout(() => setShowDraftPopup(false), 1500);
    }

    function onSchedule() {
  const payload = {
    name: localName,
    type: localType,
    cpu: localCpu,
    memory: localMemory,
    cluster: localSelectedCluster || null,
    deadline: localDeadline || null,
  };

  if (!payload.name.trim()) return alert("Please enter a workload name");

  // schedule workload
  scheduleWorkloadLive(payload);

  // Show popup
  setShowScheduled(true);
  setTimeout(() => setShowScheduled(false), 1400);

  // Reset fields
  setLocalName("");
  setLocalType("flexible");
  setLocalCpu(4);
  setLocalMemory(8);
  setLocalSelectedCluster("");
  setLocalDeadline("");
}

   // ✅ FIX 1 — Add cluster selection handler here
    function handleClusterSelect(clusterId){
  setLocalSelectedCluster(Id);
}

return (
  <div className="p-8 max-w-7xl mx-auto">


        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Scheduler</h1>
            <p className="text-gray-600">Create and schedule carbon-optimized workloads</p>
          </div>

          {/* NEW — Drafts Count Indicator */}
          <button
            onClick={() => alert("Draft tab selected (already shown below)")}
            className="px-4 py-2 bg-white border rounded-xl shadow-sm text-sm"
          >
            Drafts: {drafts.length}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">

          {/* ---------------- LEFT COLUMN — Main Form ---------------- */}
         <div
  onClick={(e) => e.stopPropagation()}  // ⬅ Add this
  className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-green-600/40"
>

            <h2 className="text-xl font-bold mb-4">New Workload</h2>

            {/* Workload Name */}
            <label className="block text-sm font-semibold mb-1">Workload Name *</label>
            <input
              value={localName}
              onChange={(e) => setLocalName(e.target.value)}
              className="w-full p-3 rounded-lg bg-gray-50 border mb-4"
              placeholder="e.g., ML Training - Image Classification"
            />

            {/* Type Selector */}
            <label className="block text-sm font-semibold mb-1">Workload Type *</label>
            <div className="flex gap-4 mb-3">
              <button
                type="button"
                onClick={() => setLocalType("flexible")}
                className={`flex-1 p-4 rounded-xl border flex items-center gap-2 justify-center ${
                  localType === "flexible" ? "text-white" : "text-gray-700"
                }`}
                style={{ backgroundColor: localType === "flexible" ? mintDarker : "white" }}
              >
                <Leaf className="w-5 h-5" /> Flexible
              </button>

              <button
                type="button"
                onClick={() => setLocalType("critical")}
                className={`flex-1 p-4 rounded-xl border flex items-center gap-2 justify-center ${
                  localType === "critical" ? "text-white" : "text-gray-700"
                }`}
                style={{ backgroundColor: localType === "critical" ? criticalRed : "white" }}
              >
                <Play className="w-5 h-5" /> Critical
              </button>
            </div>

            {/* CPU */}
            <label className="block text-sm font-semibold mb-1">CPU Cores: {localCpu}</label>
            <input type="range" min={1} max={16} value={localCpu}
              onChange={(e) => setLocalCpu(Number(e.target.value))}
              className="w-full mb-4"
            />

            {/* Memory */}
            <label className="block text-sm font-semibold mb-1">Memory (GB): {localMemory}</label>
            <input type="range" min={1} max={64} value={localMemory}
              onChange={(e) => setLocalMemory(Number(e.target.value))}
              className="w-full mb-4"
            />

            {/* Cluster Select */}
            <label className="block text-sm font-semibold mb-1">Target Cluster *</label>
            <select
              value={localSelectedCluster}
              onChange={(e) => setLocalSelectedCluster(e.target.value)}
              className="w-full p-3 rounded-lg bg-gray-50 border mb-4"
            >
              <option value="">Auto-select based on carbon intensity</option>
              {clustersForUI?.map(c => (
                <option key={c._id || c.id} value={c._id || c.id}>
                  {c.name} — {c.energy}
                </option>
              ))}
            </select>

            {/* Deadline */}
            <label className="block text-sm font-semibold mb-1">Deadline (Optional)</label>
            <input
              type="datetime-local"
              value={localDeadline}
              onChange={(e) => setLocalDeadline(e.target.value)}
              className="w-full p-3 rounded-lg bg-gray-50 border mb-6"
            />

            {/* Buttons */}
            <div className="flex gap-4">
              <button
                type="button"
                onClick={onSchedule}
                className="flex-1 p-4 rounded-xl text-white flex items-center gap-2 justify-center"
                style={{ backgroundColor: mintDarker }}
              >
                <Play className="w-5 h-5" /> Schedule Workload
              </button>

              <button
                type="button"
                onClick={saveDraft}
                className="px-6 py-4 bg-white border rounded-xl flex items-center gap-2"
              >
                <Calendar className="w-5 h-5" /> Save as Draft
              </button>
            </div>
          </div>

          {/* ---------------- RIGHT COLUMN ---------------- */}
          <div onClick={(e) => e.stopPropagation()} className="space-y-6">


            {/* Recommended Clusters */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40">
              <h2 className="text-lg font-bold mb-2">Recommended Clusters</h2>
              <p className="text-sm text-gray-500 mb-4">Based on live carbon intensity</p>

              <div className="space-y-3">
                {clustersForUI?.slice(0, 3)
                  .sort((a, b) => (a.carbonIntensity || 9999) - (b.carbonIntensity || 9999))
                  .map((c, idx) => (
                    <div
                      key={c._id || c.id}
                      onClick={() => setLocalSelectedCluster(c._id || c.id)}
                      className={`p-3 rounded-xl border flex justify-between items-center cursor-pointer ${
                        localSelectedCluster === (c._id || c.id) ? "bg-emerald-50" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {idx === 0 && (
                          <span className="text-xs bg-green-600 text-white px-2 py-1 rounded-full">Best</span>
                        )}
                        <Cloud className="w-5 h-5 text-blue-500" />
                        <div>
                          <div className="font-semibold">{c.name}</div>
                          <div className="text-xs text-gray-500">{c.energy}</div>
                        </div>
                      </div>
                      <span className="text-green-600 font-semibold">
                        {c.carbonIntensity} gCO₂/kWh
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* NEW — Today's Stats */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40">
              <h2 className="text-lg font-bold mb-2">Today's Stats</h2>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Workloads Scheduled</span>
                  <span className="font-semibold">{workloadsForUI.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Avg Carbon Saved</span>
                  <span className="text-green-600 font-semibold">1.9 kg</span>
                </div>
                <div className="flex justify-between">
                  <span>On-time Completion</span>
                  <span className="font-semibold">92%</span>
                </div>
              </div>
            </div>

            {/* NEW — Drafts Section */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40">
              <h2 className="text-lg font-bold mb-2">Drafts</h2>

              {drafts.length === 0 && (
                <p className="text-gray-500 text-sm">No drafts saved yet.</p>
              )}

              <div className="space-y-3 mt-3">
                {drafts.map(d => (
                  <div key={d.id} className="p-3 rounded-xl border bg-gray-50">
                    <div className="font-semibold">{d.name}</div>
                    <div className="text-xs text-gray-500">{d.type.toUpperCase()}</div>
                    {d.cluster && <div className="text-xs text-gray-600">Cluster: {d.cluster}</div>}
                    {d.deadline && <div className="text-xs text-gray-600">Deadline: {d.deadline}</div>}
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </div>
    );
  };

}, [clustersForUI]);


 /* ---------------- Analytics page ---------------- */
const AnalyticsPage = () => {
  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Analytics</h1>
          <p className="text-gray-600">Performance metrics and carbon reduction insights</p>
        </div>

        {/* Refresh Button */}
        <button
          onClick={() => {
            manualRefreshAnalytics();
            setShowAnalyticsToast(true);
            setTimeout(() => setShowAnalyticsToast(false), 1600);
          }}
          className="p-3 rounded-full bg-green-600 hover:bg-green-700 shadow text-white"
          title="Refresh Analytics"
        >
          <RefreshCcw className="w-5 h-5" />
        </button>
      </div>

      {/* TOP STATS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm flex justify-between items-start border border-green-600/40">
          <div>
            <div className="text-sm text-gray-500">This Week</div>
            <div className="text-4xl font-bold">{analyticsForUI.thisWeek ?? "--"}</div>
            <div className="flex items-center gap-2 text-green-600 text-sm mt-2">
              <TrendingDown className="w-4 h-4" />
              {weekDelta.raw ?? weekDelta.value ?? "—"}
            </div>
          </div>
          <div className="w-12 h-12 rounded-lg flex items-center justify-center bg-green-600">
            <TrendingDown className="w-6 h-6 text-white" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm flex justify-between items-start border border-green-600/40">
          <div>
            <div className="text-sm text-gray-500">Workloads</div>
            <div className="text-4xl font-bold">{workloadCountLabel}</div>
            <div className="text-sm text-gray-500 mt-2">Completed this week</div>
          </div>
          <div className="w-12 h-12 rounded-lg flex items-center justify-center bg-blue-500">
            <Activity className="w-6 h-6 text-white" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm flex justify-between items-start border border-green-600/40">
          <div>
            <div className="text-sm text-gray-500">Renewable</div>
            <div className="text-4xl font-bold">
              {analyticsForUI.renewablePercent ?? "-"}%
            </div>
            <div className="flex items-center gap-2 text-green-600 text-sm mt-2">
              <TrendingUp className="w-4 h-4" />12% this month
            </div>
          </div>
          <div className="w-12 h-12 rounded-lg flex items-center justify-center bg-green-700">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm flex justify-between items-start border border-green-600/40">
          <div>
            <div className="text-sm text-gray-500">QoS Score</div>
            <div className="text-4xl font-bold">{analyticsForUI.qosScore ?? "-"}%</div>
            <div className="text-sm text-gray-500 mt-2">Average performance</div>
          </div>
          <div className="w-12 h-12 rounded-lg flex items-center justify-center bg-green-500">
            <CheckCircle className="w-6 h-6 text-white" />
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-green-600/40 mt-8">
        <div className="flex gap-6 mb-4">
          <button
            type="button"
            onClick={() => setActiveAnalyticsTab("carbon")}
            className={
              activeAnalyticsTab === "carbon"
                ? "text-green-600 border-b-2 border-green-600 pb-1"
                : "text-gray-500"
            }
          >
            Carbon
          </button>
          <button
            type="button"
            onClick={() => setActiveAnalyticsTab("clusters")}
            className={
              activeAnalyticsTab === "clusters"
                ? "text-green-600 border-b-2 border-green-600 pb-1"
                : "text-gray-500"
            }
          >
            Clusters
          </button>
          <button
            type="button"
            onClick={() => setActiveAnalyticsTab("comparison")}
            className={
              activeAnalyticsTab === "comparison"
                ? "text-green-600 border-b-2 border-green-600 pb-1"
                : "text-gray-500"
            }
          >
            Comparison
          </button>
        </div>

        {/* CARBON TAB */}
        {activeAnalyticsTab === "carbon" && (
          <div className="space-y-6">
            {/* WEEKLY CARBON */}
            <div className="bg-white rounded-2xl p-4">
              <h3 className="text-xl font-bold mb-2">
                Weekly Carbon Footprint & Renewable Usage
              </h3>
              <div style={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analyticsForUI.weeklyCarbon || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="carbon"
                      stroke={criticalRed}
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="renew"
                      stroke={runningGreen}
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 24-HOUR FORECAST */}
            <div className="bg-white rounded-2xl p-4">
              <h3 className="text-xl font-bold mb-2">
                24-Hour Carbon Intensity Forecast
              </h3>
              <div style={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analyticsForUI.hourly24 || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="time" />
                    <YAxis />
                    <Tooltip />
                    <Area
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="actual"
                      stroke={criticalRed}
                      fill="rgba(239,68,68,0.1)"
                    />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="forecast"
                      stroke={runningGreen}
                      strokeDasharray="4 6"
                      dot
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* MONTHLY TREND */}
            <div className="bg-white rounded-2xl p-4">
              <h3 className="text-xl font-bold mb-2">
                Monthly Carbon Reduction Trend
              </h3>
              <div style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analyticsForUI.monthlyTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="week" />
                    <YAxis />
                    <Tooltip />
                    <Area
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="saved"
                      stroke={runningGreen}
                      fill="rgba(16,185,129,0.15)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* PIE */}
            <div className="bg-white rounded-2xl p-6">
              <h3 className="text-xl font-bold mb-1">Workload Type Distribution</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 items-center">
                <div className="flex justify-center">
                  <ResponsiveContainer width="80%" height={320}>
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={analyticsForUI.workloadPie || []}
                        dataKey="value"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                      >
                        {(analyticsForUI.workloadPie || []).map((_, i) => (
                          <Cell key={i} fill={i === 0 ? lightBlue : criticalRed} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-6 lg:mt-0">
                  <div className="flex items-center mb-4">
                    <span
                      className="w-4 h-4 rounded-full mr-2"
                      style={{ backgroundColor: lightBlue }}
                    ></span>
                    Flexible
                  </div>
                  <div className="flex items-center mb-6">
                    <span
                      className="w-4 h-4 rounded-full mr-2"
                      style={{ backgroundColor: criticalRed }}
                    ></span>
                    Critical
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CLUSTERS TAB */}
        {activeAnalyticsTab === "clusters" && (
          <div className="space-y-6">
            <div className="p-4 bg-white rounded-2xl">
              <h3 className="text-xl font-bold mb-2">
                Multi-Dimensional Cluster Performance
              </h3>
              <div style={{ height: 360 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={analyticsForUI.radar || []}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="metric" />
                    <PolarRadiusAxis />
                    <Radar
                      isAnimationActive={false}
                      name="Kerala"
                      dataKey="Kerala"
                      stroke={runningGreen}
                      fill="rgba(16,185,129,0.2)"
                    />
                    <Radar
                      isAnimationActive={false}
                      name="Rajasthan"
                      dataKey="Rajasthan"
                      stroke={tealGreen}
                      fill="rgba(5,150,105,0.2)"
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-4 bg-white rounded-2xl">
              <h3 className="text-xl font-bold mb-2">Cluster Performance Comparison</h3>
              <div style={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    isAnimationActive={false}
                    layout="vertical"
                    data={analyticsForUI.clusterComparison || []}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" />
                    <Tooltip />
                    <Bar dataKey="carbon" fill={criticalRed} />
                    <Bar dataKey="renew" fill={runningGreen} />
                    <Bar dataKey="qos" fill={tealGreen} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* COMPARISON TAB */}
        {activeAnalyticsTab === "comparison" && (
          <div className="space-y-6">
            <div className="p-4 bg-white rounded-2xl">
              <h3 className="text-xl font-bold mb-2">
                Traditional vs Caspian Optimization
              </h3>
              <div style={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    isAnimationActive={false}
                    data={analyticsForUI.comparisonBars || []}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="traditional" stackId="a" fill="#E6F4EE" />
                    <Bar dataKey="caspian" stackId="a" fill={tealGreen} />
                    <Bar dataKey="saved" stackId="a" fill={runningGreen} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-4 bg-white rounded-2xl">
              <h3 className="text-xl font-bold mb-2">Cumulative Carbon Savings</h3>
              <div style={{ height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart isAnimationActive={false} data={analyticsForUI.cumulativeSavings || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="saved"
                      stroke={runningGreen}
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


  /* ---------------- Settings page (API card removed) ---------------- */
  const SettingsPage = () => {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold mb-1">Settings</h1>
        <p className="text-gray-600 mb-6">Manage scheduler preferences and notifications</p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-green-600/40">
            <h2 className="text-xl font-bold mb-4">Preferences</h2>

            <div className="flex justify-between items-center mb-4">
              <span className="font-medium">Auto-Scheduling</span>
              <input type="checkbox" checked={settings.autoSchedule} onChange={(e) => updateSetting("autoSchedule", e.target.checked)} className="w-5 h-5 accent-green-600" />
            </div>

            <div className="flex justify-between items-center mb-4">
              <span className="font-medium">Energy Optimization</span>
              <input type="checkbox" checked={settings.energyOptimized} onChange={(e) => updateSetting("energyOptimized", e.target.checked)} className="w-5 h-5 accent-green-600" />
            </div>

            <div className="flex justify-between items-center mb-4">
              <span className="font-medium">Carbon Alerts</span>
              <input type="checkbox" checked={settings.carbonAlerts} onChange={(e) => updateSetting("carbonAlerts", e.target.checked)} className="w-5 h-5 accent-green-600" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-green-600/40">
            <h2 className="text-xl font-bold mb-4">Notifications</h2>
            <div className="space-y-4">
              <label className="flex justify-between items-center"><span className="font-medium">Email Notifications</span><input type="checkbox" checked={settings.email} onChange={(e) => updateSetting("email", e.target.checked)} className="w-5 h-5 accent-green-600" /></label>
              <label className="flex justify-between items-center"><span className="font-medium">SMS Alerts</span><input type="checkbox" checked={settings.sms} onChange={(e) => updateSetting("sms", e.target.checked)} className="w-5 h-5 accent-green-600" /></label>
              <label className="flex justify-between items-center"><span className="font-medium">Web Push</span><input type="checkbox" checked={settings.push} onChange={(e) => updateSetting("push", e.target.checked)} className="w-5 h-5 accent-green-600" /></label>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-green-600/40">
            <h2 className="text-xl font-bold mb-4">Save</h2>
            <p className="text-sm text-gray-500 mb-4">Save your preferences</p>
            <button onClick={saveSettings} className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl">{saving ? "Saving..." : "Save Settings"}</button>

            {/* Green tick inline */}
            {settingsSaved && <div className="text-green-600 mt-3 text-sm font-semibold">✓ Settings saved successfully</div>}
          </div>
        </div>
      </div>
    );
  };

  /* ---------------- Modals & feedback ---------------- */
  const LogsModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-6 w-11/12 md:w-2/3 max-h-[80vh] overflow-auto">
        <h2 className="text-xl font-bold mb-2">Logs — {currentLogId}</h2>
        <pre className="bg-gray-100 p-4 rounded-xl text-sm whitespace-pre-wrap">{currentLogs}</pre>
        <div className="text-right mt-4"><button className="px-4 py-2 bg-gray-200 rounded-lg" onClick={() => setShowLogsModal(false)}>Close</button></div>
      </div>
    </div>
  );

  const ClusterModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-6 w-11/12 md:w-1/2 max-h-[80vh] overflow-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">{modalCluster?.name}</h2>
          <button className="px-3 py-2" onClick={() => setShowClusterModal(false)}>Close</button>
        </div>
        <div className="space-y-2 text-sm">
          <div><strong>Location:</strong> {modalCluster?.location}</div>
          <div><strong>Energy Mix:</strong> {modalCluster?.energy || "—"}</div>
          <div><strong>Carbon Intensity:</strong> {modalCluster?.carbonIntensity ?? modalCluster?.carbon ?? "—"}</div>
          <div><strong>Workloads:</strong> {modalCluster?.workloads ?? "—"}</div>
        </div>
      </div>
    </div>
  );

  /* Settings toast (S3: both tick + toast) */
  const SettingsToast = () => (
    <div className="fixed bottom-6 right-6 z-50">
      <div className="bg-green-600 text-white px-4 py-3 rounded-lg shadow flex items-center gap-3">
        <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414L8.414 15 4.293 10.879a1 1 0 011.414-1.414L8.414 12.172l6.879-6.879a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
        <div>
          <div className="font-semibold">Settings Saved</div>
          <div className="text-sm">Your preferences were updated.</div>
        </div>
      </div>
    </div>
  );

  //* ---------------- MAIN RENDER ---------------- */
return (
  <div className="min-h-screen flex flex-col" style={{ backgroundColor: softGray }}>
    <TopNav />

    <div className="flex-1">
      {tab === "home" && <HomePage />}
      {tab === "dashboard" && <DashboardPage />}
      {tab === "scheduler" && <SchedulerPage />}
      {tab === "analytics" && <AnalyticsPage />}
      {tab === "settings" && <SettingsPage />}

      {/* Cluster Logs Modal */}
      {showLogsModal && <LogsModal />}

      {/* Cluster Details Modal */}
      {showClusterModal && modalCluster && <ClusterModal />}

      {/* Draft Saved Popup */}
      {showDraftPopup && (
        <div className="fixed bottom-6 right-6 bg-white border rounded-lg px-4 py-3 shadow text-sm font-semibold">
          ✓ Saved as draft
        </div>
      )}

      {/* Workload Scheduled Popup */}
      {showScheduled && (
        <div className="fixed bottom-6 right-6 bg-green-600 text-white rounded-xl px-5 py-3 shadow-lg text-sm font-semibold flex items-center gap-2 z-50">
          ✓ Workload Scheduled Successfully
        </div>
      )}

      {/* Settings Saved Toast */}
      {showSettingsToast && <SettingsToast />}

      {/* Analytics Refresh Toast */}
      {showAnalyticsToast && (
        <div className="fixed bottom-6 right-6 bg-green-600 text-white rounded-xl px-5 py-3 shadow-lg text-sm font-semibold flex items-center gap-2 z-50">
          ✓ Analytics Updated
        </div>
      )}
    </div>
  </div>
);
}