const express=require("express");
const Workload=require("../models/Workload.cjs");
const {summarize}=require("../engine/analytics.cjs");
module.exports=function(){
 const router=express.Router();
 router.get("/",async(req,res)=>{try{res.json(summarize(await Workload.find({tenantId:req.tenantId}).select("status carbonSavedGrams").lean()));}catch(e){res.status(500).json({error:"Analytics unavailable"});}});
 return router;
};
