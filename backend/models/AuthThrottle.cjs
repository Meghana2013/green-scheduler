const m=require("mongoose");
module.exports=m.models.AuthThrottle||m.model("AuthThrottle",new m.Schema({_id:String,count:{type:Number,required:true},expiresAt:{type:Date,required:true,index:{expires:0}}},{versionKey:false}));
