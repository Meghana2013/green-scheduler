function summarize(workloads){
 const counts={}; let measured=0,saved=0;
 for(const w of workloads){const key=w.status||"unknown";counts[key]=(counts[key]||0)+1;if(Number.isFinite(w.carbonSavedGrams)){measured++;saved+=w.carbonSavedGrams;}}
 return {totalWorkloads:workloads.length,statusCounts:counts,measuredWorkloads:measured,carbonSavedGrams:measured?saved:null,weeklyCarbon:[],hourly24:[],monthlyTrend:[],renewablePercent:null,qosScore:null,thisWeek:null,weekDelta:null};
}
module.exports={summarize};
