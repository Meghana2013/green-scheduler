// If analytics is computed dynamically, you may not need a schema.
// But I will add a minimal one for structure.

import mongoose from "mongoose";

const analyticsSchema = new mongoose.Schema({
  date: String,
  carbon: Number,
  renewable: Number,
  energyCost: Number,
});

export default mongoose.model("Analytics", analyticsSchema);
