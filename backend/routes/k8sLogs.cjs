const express = require("express");

module.exports = function (logFetcher) {
  const router = express.Router();

  router.get("/logs/:id", async (req, res) => {
    try {
      const jobId = req.params.id;

      const out = await logFetcher.getLogs(jobId);

      res.json(out);

    } catch (err) {
      res.status(500).json({ ok: false, logs: err.message });
    }
  });

  return router;
};
