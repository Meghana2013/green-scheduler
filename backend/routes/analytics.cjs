// routes/analytics.cjs
const express = require("express");

let analytics = {
  weeklyCarbon: [
    { day: "Mon", carbon: 42, renew: 25 },
    { day: "Tue", carbon: 38, renew: 28 },
    { day: "Wed", carbon: 46, renew: 30 },
    { day: "Thu", carbon: 51, renew: 26 },
    { day: "Fri", carbon: 39, renew: 31 },
    { day: "Sat", carbon: 35, renew: 33 },
    { day: "Sun", carbon: 29, renew: 36 }
  ],
  hourly24: [
    { time: "00:00", actual: 32, forecast: 28 },
    { time: "01:00", actual: 29, forecast: 25 },
    { time: "02:00", actual: 27, forecast: 24 },
    { time: "03:00", actual: 26, forecast: 23 },
    { time: "04:00", actual: 25, forecast: 22 },
    { time: "05:00", actual: 28, forecast: 24 },
    { time: "06:00", actual: 30, forecast: 27 },
    { time: "07:00", actual: 35, forecast: 30 }
  ],
  monthlyTrend: [
    { week: "Week 1", total: 240, saved: 60 },
    { week: "Week 2", total: 230, saved: 55 },
    { week: "Week 3", total: 260, saved: 70 },
    { week: "Week 4", total: 250, saved: 68 }
  ],
  renewablePercent: 62,
  qosScore: 93,
  thisWeek: "240g",
  weekDelta: "-12%"
};

module.exports = function (io) {
  const router = express.Router();

  router.get("/", (req, res) => {
    res.json(analytics);
  });

  router.post("/", (req, res) => {
    analytics = req.body;
    io.emit("analytics:update", analytics);
    res.json({ ok: true });
  });

  return router;
};
