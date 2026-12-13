// index.cjs
if(process.env.NODE_ENV!=="production")require("dotenv").config({quiet:true});
const runtime=require("./config/runtime.cjs");let config;try{config=runtime.validate();}catch(e){console.error(e.message);process.exit(1);}
const express = require("express");
const http = require("http");
const cors = require("cors");
const mongoose = require("mongoose");
const { Server } = require("socket.io");


const createScheduler = require("./services/scheduler.cjs");

// Models
const Cluster = require("./models/cluster.cjs");
const Workload = require("./models/Workload.cjs");

// Express app setup
const app = express();
const {originPolicy,headers,limiter}=require("./services/security.cjs");
const allowedOrigin=originPolicy(config.origins);
app.disable("x-powered-by");
app.set("trust proxy",config.proxies.length?config.proxies:false);
app.use(runtime.transport(config));
app.use(headers);
app.use((req,res,next)=>allowedOrigin(req.get("origin"))?next():res.status(403).json({error:"Origin denied"}));
app.use(cors({origin:(origin,cb)=>cb(null,allowedOrigin(origin))}));
let poolMonitor;
const ops=require("./services/operations.cjs").createOperations({connected:()=>mongoose.connection.readyState===1});
app.get("/api/live",(req,res)=>res.json({ok:true}));
app.get("/api/ready",(req,res)=>res.status(ops.ready()?200:503).json({ok:ops.ready()}));
app.get("/api/operations/metrics",(req,res)=>{const {timingSafeEqual}=require("node:crypto"),key=process.env.OPERATIONS_TOKEN||"",supplied=req.get("authorization")||"",expected="Bearer "+key;if(key.length<32||Buffer.byteLength(supplied)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return res.status(403).json({error:"Permission denied"});res.json({...ops.snapshot(),memory:process.memoryUsage(),pool:poolMonitor?.snapshot()});});
app.use("/api",(req,res,next)=>req.path==="/health"?next():ops.middleware(req,res,next));
app.use("/api",(req,res,next)=>{req.durableAudit=true;next();},require("./services/audit.cjs").middleware);
app.use("/api",limiter());
app.use(express.json({limit:"32kb"}));
app.get("/api/health", (req, res) => {
  const ready = ops.ready();
  res.status(ready ? 200 : 503).json({ ok: ready, database: ready ? "connected" : "unavailable" });
});

const User=require("./models/User.cjs"),Session=require("./models/Session.cjs");
const auth=require("./services/auth.cjs");
app.use("/api/auth/verification",require("./routes/verification.cjs")(User,Session));
const AuthThrottle=require("./models/AuthThrottle.cjs"),D=require("./services/distributed-auth.cjs");
const transaction=fn=>mongoose.connection.transaction(fn);
app.use("/api/auth",require("./routes/auth.cjs")(User,Session,{
 throttle:D.throttle(AuthThrottle,{scope:"auth-ip",limit:8,key:req=>req.ip}),
 account:D.throttle(AuthThrottle,{scope:"auth-account",limit:5,key:req=>auth.normalizeEmail(req.body?.email)}),
 issue:D.issuer(User,Session,transaction),revokeAll:D.revokeAll(User,Session,transaction)
}));
const Membership=require("./models/Membership.cjs"),Organization=require("./models/Organization.cjs"),tenant=require("./services/tenant.cjs");
app.use("/api",auth.requireSession(Session));
app.use("/api/organizations",require("./routes/organizations.cjs")(Membership,Organization));
app.use("/api",tenant.resolve(Membership,Organization));
app.use("/api",(req,res,next)=>req.auth.role==="member"?res.status(403).json({error:"Permission denied"}):next());
app.use("/api/audit",require("./routes/audit.cjs")());
app.use("/api/onboarding",require("./routes/onboarding.cjs")());
app.use("/api/subscriptions",require("./routes/subscriptions.cjs")());
app.use("/api",tenant.tenantAuthorize,(req,res,next)=>req.method==="GET"||/^\/workloads\/[^/]+\/cancel\/?$/.test(req.path)?next():require("./services/entitlements.cjs").gate(req,res,next));

app.use("/api/users",require("./routes/users.cjs")(User));
// HTTP + Socket server
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: (origin,cb)=>cb(null,allowedOrigin(origin)) },
  allowRequest: (req,cb)=>cb(null,false), // disabled until authenticated tenant-scoped events
});

// ---------------------------
// 1️⃣ CONNECT TO MONGODB
// ---------------------------
const { connectDatabase } = require("./config/database.cjs");

// ---------------------------
// 2️⃣ INITIALIZE KUBERNETES (SAFE MODE)
// ---------------------------
let k8sClient = null; // Kubernetes execution deferred until Phase 2 safety checks // returns null if kubeconfig missing
let cleanupService = null;

// Only create cleanup service if Kubernetes client works
if (k8sClient) {
  const createCleanupService = require("./services/k8s/cleanup.cjs");
  cleanupService = createCleanupService({
    k8sApi: k8sClient.k8sApi,
  });
  // Automatic cleanup disabled until ownership-scoped deletion is implemented.
} else {
  console.log("⚠ Kubernetes disabled — no kubeconfig found.");
}

// ---------------------------
// 3️⃣ SCHEDULER SETUP
// ---------------------------
let scheduler = createScheduler({
  ClusterModel: Cluster,
  WorkloadModel: Workload,
  io,
  k8s: k8sClient, // may be null (safe)
});

// Start scheduler auto mode ONLY if Kubernetes is connected
if (scheduler && k8sClient) {
  scheduler.startAuto();
  console.log("Scheduler auto-run enabled ✔");
} else {
  console.log("⚠ Scheduler auto-run disabled (Kubernetes not available).");
}

// ---------------------------
// 4️⃣ ROUTES
// ---------------------------

// Analytics API (always available)
const carbonRouter=require("./routes/carbon.cjs")(io);
app.use("/api/carbon",carbonRouter);
app.use("/api/orchestration",require("./routes/orchestration.cjs")({Workload,Cluster}));
app.use("/api/intelligence",require("./routes/intelligence.cjs")());
app.use("/api/analytics", require("./routes/analytics.cjs")(io));

// Clusters API
app.use("/api/clusters", require("./routes/clusters.cjs")(io));

// Workloads API
app.use("/api/workloads", require("./routes/workloads.cjs")(io));

// Scheduler Route
app.use("/api/scheduler", require("./routes/scheduler.cjs")(io, Cluster, Workload, scheduler));

app.use("/api/settings", require("./routes/settingsRoutes.cjs"));

// Kubernetes Cleanup Route (ONLY IF K8s connected)
if (k8sClient) {
  console.log("Kubernetes cleanup routes disabled pending ownership checks");
} else {
  console.log("⚠ /api/k8s routes disabled — Kubernetes offline");
}
const createMetricsService = require("./services/k8s/metrics.cjs");

let metricsService = createMetricsService({
  k8sApi: k8sClient ? k8sClient.k8sApi : null
});

const metricsRoute = require("./routes/metrics.cjs")(metricsService);
app.use("/api/metrics", metricsRoute);

// 4️⃣ ROUTES (your existing routes above)

// --- DEMO LOGS API (add here) ---
app.get("/api/logs/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const workload = await Workload.findOne({_id:id,tenantId:req.tenantId});
    if (!workload) {
      return res.status(404).json({ error: "Workload not found, no logs available." });
    }

    return res.json({ logs: [], available: false, reason: "Execution not enabled" });

  } catch (err) {
    return res.status(500).json({ error: "Error fetching demo logs." });
  }
});

// ---------------------------
// 5️⃣ START SERVER
// ---------------------------
const PORT = config.port;

let stopping=false;
function shutdown(){if(stopping)return;stopping=true;const hard=setTimeout(()=>process.exit(1),40000);ops.shutdown({stop:()=>scheduler.stopAuto(),close:()=>new Promise(resolve=>{io.close(resolve);server.closeIdleConnections();}),disconnect:()=>mongoose.disconnect(),force:()=>server.closeAllConnections()}).then(ok=>{clearTimeout(hard);process.exit(ok?0:1);});}
process.once("SIGTERM",shutdown);process.once("SIGINT",shutdown);
connectDatabase(mongoose,process.env,client=>{poolMonitor=require("./services/pool-monitor.cjs").monitor(client);}).then(async () => {
  require("./services/audit.cjs").config();
  await Promise.all([require("./models/AuditEvent.cjs"),User,Session,AuthThrottle,Membership,Organization,require('./models/Subscription.cjs'),require('./models/Invitation.cjs'),Cluster,Workload,require("./models/Settings.cjs"),require("./models/CarbonReading.cjs")].map(m=>m.init()));
  const auditIndexes=await require("./models/AuditEvent.cjs").collection.indexes();if(auditIndexes.some(i=>i.expireAfterSeconds!==undefined))throw Error("Unsafe audit TTL index");
  server.requestTimeout=30000;server.headersTimeout=15000;server.keepAliveTimeout=5000;
  if(stopping)return;
  server.listen(PORT, () => {console.log("Server listening on port", PORT);});
}).catch(() => { console.error("Database startup failed"); process.exit(1); });
