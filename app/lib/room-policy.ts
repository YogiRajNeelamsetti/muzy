import type { Prisma } from "@prisma/client";
import { prismaClient as db } from "./db";
export class RoomError extends Error { constructor(message:string,public status=403){super(message)} }
async function hostLock(tx:Prisma.TransactionClient, hostId:string) {
 const rows=await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "User" WHERE id=${hostId} FOR UPDATE`;
 if(!rows.length)throw new RoomError("Room unavailable",404);
}
export async function updatePolicy(hostId:string,actorId:string,policy:{limit:number;paused:boolean}){
 if(actorId!==hostId)throw new RoomError("Only the host can change room settings");
 if(!Number.isInteger(policy.limit)||policy.limit<1||policy.limit>10||typeof policy.paused!=="boolean")throw new RoomError("Choose a limit from 1 to 10",400);
 return db.$transaction(async tx=>{
  await hostLock(tx,hostId);
  const data={limit:policy.limit,paused:policy.paused};
  return tx.roomSettings.upsert({where:{hostId},create:{hostId,...data},update:data});
 });
}
export async function blockParticipant(hostId:string,actorId:string,participantId:string,blocked:boolean){
 if(actorId!==hostId)throw new RoomError("Only the host can moderate");
 if(participantId===hostId)throw new RoomError("You cannot block yourself",400);
 return db.$transaction(async tx=>{
  await hostLock(tx,hostId);
  if(!await tx.user.findUnique({where:{id:participantId}}))throw new RoomError("Participant unavailable",404);
  if(blocked)await tx.roomBlock.upsert({where:{hostId_participantId:{hostId,participantId}},create:{hostId,participantId},update:{}});
  else await tx.roomBlock.deleteMany({where:{hostId,participantId}});
  return {blocked};
 });
}
export async function submitTrack(hostId:string,actorId:string,track:{url:string;extractedId:string;title:string;smallImg:string;bigImg:string}){
 return db.$transaction(async tx=>{
  await hostLock(tx,hostId);
  if(await tx.roomBlock.findUnique({where:{hostId_participantId:{hostId,participantId:actorId}}}))throw new RoomError("The host has blocked your submissions and votes");
  const settings=await tx.roomSettings.findUnique({where:{hostId}});
  if(settings?.paused)throw new RoomError("New submissions are paused",409);
  const pending={userId:hostId,played:false,active:true};
  if(await tx.stream.count({where:pending})>=20)throw new RoomError("The room queue is full",409);
  if(await tx.stream.count({where:{...pending,addedBy:actorId}})>=(settings?.limit??3))throw new RoomError("Your queue limit is reached. Wait for a track to play.",409);
  if(await tx.stream.findFirst({where:{...pending,extractedId:track.extractedId}}))throw new RoomError("This track is already in the queue",409);
  return tx.stream.create({data:{...track,userId:hostId,addedBy:actorId,type:"Youtube"}});
 });
}
