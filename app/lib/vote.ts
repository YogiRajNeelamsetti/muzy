import { prismaClient } from "./db";
import { authOptions } from "./auth";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function setVote(req: Request, selected: boolean) {
  const email = (await getServerSession(authOptions))?.user?.email;
  const user = email && (await prismaClient.user.findUnique({ where: { email } }));
  if (!user) return NextResponse.json({ message: "Sign in to vote" }, { status: 401 });
  const streamId = (await req.json().catch(() => null))?.streamId;
  if (typeof streamId !== "string")
    return NextResponse.json({ message: "Missing track" }, { status: 400 });
  const vote = { userId: user.id, streamId };
  const result = await prismaClient.$transaction(async (tx) => {
    const track=await tx.stream.findUnique({where:{id:streamId},select:{userId:true}});
    if(!track)return null;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${track.userId} FOR UPDATE`;
    if(await tx.roomBlock.findUnique({where:{hostId_participantId:{hostId:track.userId,participantId:user.id}}}))return {blocked:true};
    const rows = await tx.$queryRaw<
      Array<{ id: string }>
    >`SELECT id FROM "Stream" WHERE id=${streamId} AND active AND NOT played FOR UPDATE`;
    if (!rows.length) return null;
    if (selected) await tx.upvote.createMany({ data: [vote], skipDuplicates: true });
    else await tx.upvote.deleteMany({ where: vote });
    return { haveUpvoted: selected, upvotes: await tx.upvote.count({ where: { streamId } }) };
  });
  if(result && "blocked" in result)return NextResponse.json({message:"The host has blocked your votes"},{status:403});
  return result
    ? NextResponse.json(result)
    : NextResponse.json({ message: "Track left queue" }, { status: 409 });
}
