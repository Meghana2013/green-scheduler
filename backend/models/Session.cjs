const mongoose=require("mongoose");
module.exports=mongoose.models.Session||mongoose.model("Session",new mongoose.Schema({digest:{type:String,required:true,unique:true},user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,index:true},authVersion:{type:Number,default:0},expiresAt:{type:Date,required:true,index:{expires:0}}},{timestamps:true}));
