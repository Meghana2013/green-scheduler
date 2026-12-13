const mongoose=require("mongoose");
const schema=new mongoose.Schema({tenantId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true,index:true},clusterId:{type:String,required:true},zone:String,intensity:Number,observedAt:Date,estimated:Boolean,source:String,latitude:Number,longitude:Number,fetchedAt:Date});
schema.index({clusterId:1,observedAt:1,latitude:1,longitude:1},{unique:true});
module.exports=mongoose.models.CarbonReading||mongoose.model("CarbonReading",schema);
