const assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),m=require("mongoose"),{randomBytes}=require("node:crypto");
const {createOrchestrator}=require("../services/k8s/orchestrator.cjs"),{createLifecycle}=require("../services/k8s/lifecycle.cjs");
const ns="caspian-ci",foreign="caspian-foreign",actor="system:serviceaccount:"+ns+":executor";
assert.equal(process.env.CASPIAN_K8S_CI,"true");assert.equal(process.env.GITHUB_ACTIONS,"true");
const cfg=process.env.KUBECONFIG;assert.ok(cfg&&cfg.startsWith(process.env.RUNNER_TEMP+"/caspian-kind-"));
function k(args,body,as=true){try{return execFileSync("kubectl",["--kubeconfig",cfg,"--context","kind-caspian-ci",...(as?["--as",actor]:[]),...args],{input:body?JSON.stringify(body):undefined,encoding:"utf8",timeout:150000,stdio:["pipe","pipe","pipe"]});}catch(e){const msg=String(e.stderr);throw Object.assign(Error(msg),{code:/AlreadyExists/.test(msg)?409:/NotFound/.test(msg)?404:/Forbidden/.test(msg)?403:500});}}
const json=(args,body,as)=>JSON.parse(k(args,body,as));
const api={createNamespacedJob:({namespace,body})=>json(["-n",namespace,"create","-f","-","-o","json"],body),readNamespacedJob:({namespace,name})=>json(["-n",namespace,"get","job",name,"-o","json"]),deleteNamespacedJob:({namespace,name,body})=>{ // raw DELETE with UID preconditions via local authenticated proxy is avoided; use actual client below
 throw Error("Use driver delete");}};
(async()=>{const K=await import("@kubernetes/client-node");const kc=new K.KubeConfig();kc.loadFromFile(cfg);assert.equal(kc.getCurrentContext(),"kind-caspian-ci");const clusterConfig=kc.getCurrentCluster();assert.match(clusterConfig.server,/^https:\/\/127\.0\.0\.1:/);
 // Use a short-lived scoped service account token, never the admin identity for lifecycle calls.
 const token=k(["-n",ns,"create","token","executor","--duration=10m"],undefined,false).trim();
 const scoped=new K.KubeConfig();scoped.loadFromOptions({clusters:[clusterConfig],users:[{name:"executor",token}],contexts:[{name:"fixture",cluster:clusterConfig.name,user:"executor"}],currentContext:"fixture"});
 const batch=scoped.makeApiClient(K.BatchV1Api);
 const name="caspian_k8s_ci_"+randomBytes(8).toString("hex");await m.connect("mongodb://127.0.0.1:27018/"+name+"?directConnection=true&replicaSet=rs0");
 try{const W=require("../models/Workload.cjs"),C=require("../models/cluster.cjs");await Promise.all([W.init(),C.init()]);const tenantId=new m.Types.ObjectId(),c=await C.create({tenantId,name:"ci",cpuAllocated:0.1,memoryAllocated:0.0625,workloads:1}),job=await W.create({tenantId,name:"ci",type:"batch",cpu:0.1,memory:0.0625,status:"scheduled",allocationVersion:2,assignedClusterId:String(c._id)});
 const image=process.env.CASPIAN_CI_IMAGE;assert.match(image,/@sha256:[a-f0-9]{64}$/);
 const normalize=async p=>{try{return await p;}catch(e){throw Object.assign(Error("Kubernetes API failure"),{code:e.code??e.statusCode??e.response?.status});}};
 let lose=true;const driver={createNamespacedJob:async a=>{const obj=await normalize(batch.createNamespacedJob(a));if(lose){lose=false;throw Error("lost response");}return obj;},readNamespacedJob:a=>normalize(batch.readNamespacedJob(a)),deleteNamespacedJob:a=>normalize(batch.deleteNamespacedJob(a))};
 const o=createOrchestrator({api:driver,namespace:ns,owner:"ci",tenantId,clusterId:String(c._id),image,enabled:true}),l=createLifecycle({connection:m.connection,Workload:W,Cluster:C,orchestrator:o});
 await assert.rejects(batch.listNamespacedJob({namespace:foreign}));await assert.rejects(batch.listNamespacedJob({namespace:ns})); // role deliberately excludes list
 const unsafe={apiVersion:"batch/v1",kind:"Job",metadata:{name:"unsafe"},spec:{template:{spec:{restartPolicy:"Never",containers:[{name:"bad",image,securityContext:{privileged:true}}]}}}};
 const unsafePod={apiVersion:"v1",kind:"Pod",metadata:{name:"unsafe-direct"},spec:unsafe.spec.template.spec};
 assert.throws(()=>k(["-n",ns,"create","-f","-"],unsafePod,false),e=>e.code===403&&/PodSecurity/.test(e.message));
 k(["-n",ns,"create","-f","-"],unsafe);
 const deadline=Date.now()+60000;let denied=false;
 while(Date.now()<deadline){const events=json(["-n",ns,"get","events","--field-selector","involvedObject.name=unsafe","-o","json"],undefined,false);if(events.items.some(e=>e.reason==="FailedCreate"&&/PodSecurity/.test(e.message))){denied=true;break;}await new Promise(r=>setTimeout(r,500));}
 assert.ok(denied,"unsafe Job controller must report PodSecurity denial");
 assert.equal(json(["-n",ns,"get","pods","-l","job-name=unsafe","-o","json"],undefined,false).items.length,0);
 k(["-n",ns,"delete","job","unsafe","--wait=true"],undefined,false);
 await assert.rejects(l.dispatch(job._id),/lost response/);assert.equal(await l.dispatch(job._id),null);let current=await W.findById(job._id);assert.equal(current.status,"dispatching");await l.recover(current);current=await W.findById(job._id);assert.equal(current.status,"running");const obj=await o.inspect(current);
 k(["-n",ns,"wait","--for=condition=complete","job/"+obj.metadata.name,"--timeout=120s"],undefined,false);
 const pods=json(["-n",ns,"get","pods","-l","job-name="+obj.metadata.name,"-o","json"],undefined,false);assert.equal(pods.items.length,1);assert.equal(pods.items[0].status.containerStatuses[0].state.terminated.exitCode,0);
 await Promise.all([l.monitor(current),l.monitor(current)]);current=await W.findById(job._id);assert.equal(current.status,"completed");assert.ok(current.allocationReleasedAt);const after=await C.findById(c._id);assert.deepEqual([after.cpuAllocated,after.memoryAllocated,after.workloads],[0,0,0]);
 await assert.rejects(batch.deleteNamespacedJob({namespace:ns,name:obj.metadata.name,body:{preconditions:{uid:"00000000-0000-0000-0000-000000000000"}}}));await o.inspect(current);await o.cleanup(current);
 k(["-n",ns,"wait","--for=delete","job/"+obj.metadata.name,"--timeout=120s"],undefined,false);console.log("Disposable Kubernetes: actual pod exit 0; RBAC and admission denied; one job, one release, UID cleanup passed");
 }finally{await m.connection.dropDatabase();await m.disconnect();}
})().catch(e=>{console.error(e);process.exitCode=1;});
