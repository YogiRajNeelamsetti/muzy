import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth";
import { prismaClient as db } from "@/app/lib/db";
import { updatePolicy,RoomError } from "@/app/lib/room-policy";
type Context={params:Promise<{hostId:string}>};
export async function GET(_:Request,{params}:Context){
 const {hostId}=await params;
 if(!await db.user.findUnique({where:{id:hostId}}))return NextResponse.json({message:"Room unavailable"},{status:404});
 const email=(await getServerSession(authOptions))?.user?.email;
 const user=email?await db.user.findUnique({where:{email}}):null;
 const settings=await db.roomSettings.findUnique({where:{hostId}});
 const blocked=user?Boolean(await db.roomBlock.findUnique({where:{hostId_participantId:{hostId,participantId:user.id}}})):false;
 const pending=user?await db.stream.count({where:{userId:hostId,addedBy:user.id,played:false,active:true}}):0;
 const participants=user?.id===hostId?await db.stream.findMany({where:{userId:hostId},distinct:["addedBy"],select:{addedBy:true},take:100}):[];
 const blocks=user?.id===hostId?await db.roomBlock.findMany({where:{hostId}}):[];
 return NextResponse.json({limit:settings?.limit??3,paused:settings?.paused??false,blocked,pending,signedIn:Boolean(user),isHost:user?.id===hostId,participants:[...new Set([...participants.map(p=>p.addedBy),...blocks.map(b=>b.participantId)])].filter(id=>id!==hostId).map(id=>({id,blocked:blocks.some(b=>b.participantId===id)}))});
}
export async function PATCH(req:Request,{params}:Context){
 const {hostId}=await params;
 const email=(await getServerSession(authOptions))?.user?.email;
 const user=email?await db.user.findUnique({where:{email}}):null;
 if(!user)return NextResponse.json({message:"Sign in first"},{status:401});
 try{return NextResponse.json(await updatePolicy(hostId,user.id,await req.json()))}
 catch(e){return NextResponse.json({message:e instanceof RoomError?e.message:"Couldn’t save settings"},{status:e instanceof RoomError?e.status:400})}
}
