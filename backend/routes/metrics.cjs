const express = require("express");

module.exports = function(metricsService) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const data = await metricsService.getResourceUsage();
    res.json(data);
  });

  return router;
};
