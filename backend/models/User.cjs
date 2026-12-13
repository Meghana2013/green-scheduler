const mongoose=require("mongoose");
module.exports=mongoose.models.User||mongoose.model("User",new mongoose.Schema({email:{type:String,required:true,unique:true},passwordHash:{type:String,required:true,select:false},role:{type:String,enum:require("../services/rbac.cjs").roles,default:"member"},disabled:{type:Boolean,default:false}},{timestamps:true}));
