import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth";
import { prismaClient as db } from "@/app/lib/db";
import { blockParticipant,RoomError } from "@/app/lib/room-policy";
type Context={params:Promise<{hostId:string;participantId:string}>};
async function change(req:Request,{params}:Context){
 const {hostId,participantId}=await params;
 const email=(await getServerSession(authOptions))?.user?.email;
 const user=email?await db.user.findUnique({where:{email}}):null;
 if(!user)return NextResponse.json({message:"Sign in first"},{status:401});
 try{return NextResponse.json(await blockParticipant(hostId,user.id,participantId,req.method==="PUT"))}
 catch(e){return NextResponse.json({message:e instanceof RoomError?e.message:"Couldn’t update participant"},{status:e instanceof RoomError?e.status:500})}
}
export const PUT=change;
export const DELETE=change;
