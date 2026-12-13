const mongoose = require("mongoose");

const SettingsSchema = new mongoose.Schema({tenantId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true,index:true},
  carbonMode: { type: String, default: "auto" },
  schedulerInterval: { type: Number, default: 15 },
  updatedAt: { type: Date, default: Date.now }
});

SettingsSchema.index({tenantId:1},{unique:true,partialFilterExpression:{tenantId:{$type:'objectId'}}});
module.exports = mongoose.model("Settings", SettingsSchema);
