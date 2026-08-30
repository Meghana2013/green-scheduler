const mongoose = require("mongoose");

const SettingsSchema = new mongoose.Schema({
  carbonMode: { type: String, default: "auto" },
  schedulerInterval: { type: Number, default: 15 },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Settings", SettingsSchema);
