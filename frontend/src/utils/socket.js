import { io } from "socket.io-client";
const socket = io("http://localhost:5000"); // or BASE_URL

useEffect(() => {
  socket.on("connect", () => console.log("socket connected", socket.id));
  socket.on("workload:scheduled", (w) => {
    // update workloads state: prepend or update by id
  });
  socket.on("workload:update", (w) => {
    // update workloads table
  });
  socket.on("clusters:update", (c) => {
    // optionally refetch clusters or update cluster counts
  });
  socket.on("analytics:update", (analytics) => {
    // set liveAnalytics
  });

  return () => {
    socket.disconnect();
  };
}, []);
