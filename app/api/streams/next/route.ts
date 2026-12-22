import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/app/lib/auth";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  const user = await prismaClient.user.findFirst({
    where: {
      email: session?.user?.email ?? "",
    },
  });

  if (!user) {
    return NextResponse.json(
      {
        message: "Unauthenticated",
      },
      {
        status: 403,
      },
    );
  }

  const body = await req.json().catch(() => null);
  if (
    !body ||
    typeof body.commandId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,64}$/.test(body.commandId) ||
    (body.expected !== null && typeof body.expected !== "string")
  ) {
    return NextResponse.json({ message: "Invalid playback command" }, { status: 400 });
  }
  const userId = user.id;
  const commandId = body.commandId;
  const outcome = await prismaClient.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const previous = await tx.playbackCommand.findUnique({
      where: { userId_commandId: { userId, commandId } },
    });
    if (previous) return { streamId: previous.streamId };
    const current = await tx.currentStream.findUnique({ where: { userId } });
    if ((current?.streamId ?? null) !== body.expected) return null;
    const candidates = await tx.stream.findMany({
      where: { userId, played: false, active: true },
      include: { _count: { select: { upvotes: true, downvotes: true } } },
    });
    candidates.sort((a, b) =>
      (b._count.upvotes - b._count.downvotes) - (a._count.upvotes - a._count.downvotes) ||
      a.createAt.getTime() - b.createAt.getTime() || a.id.localeCompare(b.id)
    );
    const next = candidates[0];
    const streamId = next?.id ?? null;
    if (next)
      await tx.stream.update({
        where: { id: next.id, played: false },
        data: { played: true, playedTs: new Date() },
      });
    await tx.currentStream.upsert({
      where: { userId },
      create: { userId, streamId, playing: Boolean(next), positionSec: 0, updatedAt: new Date() },
      update: { streamId, playing: Boolean(next), positionSec: 0, updatedAt: new Date() },
    });
    await tx.playbackCommand.create({ data: { userId, commandId, streamId } });
    return { streamId };
  });
  if (!outcome) return NextResponse.json({ message: "Playback already changed" }, { status: 409 });
  return NextResponse.json(outcome);
}
