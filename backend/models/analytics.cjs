// If analytics is computed dynamically, you may not need a schema.
// But I will add a minimal one for structure.

const mongoose = require("mongoose");

const analyticsSchema = new mongoose.Schema({
  date: String,
  carbon: Number,
  renewable: Number,
  energyCost: Number,
});

module.exports = mongoose.models.Analytics || mongoose.model("Analytics", analyticsSchema);
