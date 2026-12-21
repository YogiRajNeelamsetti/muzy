import {NextResponse} from "next/server";
import {prismaClient} from "@/app/lib/db";
export const dynamic="force-dynamic";
export async function GET(){
 if(!process.env.NEXTAUTH_SECRET||!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET)return NextResponse.json({ready:false},{status:503});
 try{
  await Promise.race([prismaClient.user.findFirst({select:{id:true}}),new Promise((_,reject)=>setTimeout(()=>reject(new Error("Timeout")),3000))]);
  return NextResponse.json({ready:true});
 }catch{return NextResponse.json({ready:false},{status:503})}
}
