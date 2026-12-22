const testUrl=new URL(process.env.DATABASE_URL||"http://missing");
if(!["localhost","127.0.0.1"].includes(testUrl.hostname))throw Error("Tests require an explicit local disposable DATABASE_URL");
const assert=require("node:assert/strict");
const {PrismaClient}=require("@prisma/client");
const db=new PrismaClient();
(async()=>{
 const {submitTrack,updatePolicy,blockParticipant}=require("../app/lib/room-policy.ts");
 const host=await db.user.create({data:{email:crypto.randomUUID()+"@test.local",provider:"Google"}});
 const listener=await db.user.create({data:{email:crypto.randomUUID()+"@test.local",provider:"Google"}});
 const track={url:"https://youtube.com/watch?v=fixture",extractedId:"fixture",title:"Test track",smallImg:"",bigImg:""};
 try{
 await assert.rejects(()=>updatePolicy(host.id,listener.id,{limit:1,paused:false}),/host/i);
 await assert.rejects(()=>updatePolicy(host.id,host.id,{limit:11,paused:false}),/limit/i);
 await updatePolicy(host.id,host.id,{limit:1,paused:false,hostId:listener.id});
 assert.equal(await db.roomSettings.findUnique({where:{hostId:listener.id}}),null);
 assert.equal((await db.roomSettings.findUnique({where:{hostId:host.id}})).limit,1);
 const results=await Promise.allSettled([submitTrack(host.id,listener.id,track),submitTrack(host.id,listener.id,track)]);
 assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
 await blockParticipant(host.id,host.id,listener.id,true);
 const Module=require("node:module"),original=Module._load;
 Module._load=function(name,...args){if(name==="next-auth")return {getServerSession:async()=>({user:{email:listener.email}})};return original.call(this,name,...args)};
 const {setVote}=require("../app/lib/vote.ts");
 const pending=await db.stream.findFirst({where:{userId:host.id,played:false}});
 assert.equal((await setVote(new Request("http://localhost",{method:"POST",body:JSON.stringify({streamId:pending.id})}),"up")).status,403);
 await assert.rejects(()=>submitTrack(host.id,listener.id,track),/blocked/i);
 await assert.rejects(()=>blockParticipant(host.id,host.id,host.id,true),/yourself/i);
 await blockParticipant(host.id,host.id,listener.id,false);
 const request=()=>new Request("http://localhost",{method:"POST",body:JSON.stringify({streamId:pending.id})});
 assert.equal((await (await setVote(request(),"up")).json()).score,1);
 assert.equal((await (await setVote(request(),"down")).json()).score,-1);
 assert.equal((await (await setVote(request(),"none")).json()).score,0);
 Module._load=original;
 await updatePolicy(host.id,host.id,{limit:3,paused:true});
 await assert.rejects(()=>submitTrack(host.id,listener.id,track),/paused/i);
 await updatePolicy(host.id,host.id,{limit:3,paused:false});
 await submitTrack(host.id,listener.id,{...track,extractedId:"second"});
 console.log("Room ownership, concurrent limit, pause and block PASS");
 }finally{
 await db.stream.deleteMany({where:{userId:host.id}});
 await db.roomBlock.deleteMany({where:{hostId:host.id}});
 await db.roomSettings.deleteMany({where:{hostId:host.id}});
 await db.user.deleteMany({where:{id:{in:[host.id,listener.id]}}});
 await db.$disconnect();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
