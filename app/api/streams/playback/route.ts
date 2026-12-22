import { authOptions } from "@/app/lib/auth";
import { prismaClient } from "@/app/lib/db";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const email = (await getServerSession(authOptions))?.user?.email;
  const host = email && await prismaClient.user.findUnique({ where: { email } });
  if (!host) return NextResponse.json({ message: "Sign in as the host to control playback." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.streamId !== "string" || typeof body.playing !== "boolean" ||
      typeof body.positionSec !== "number" || !Number.isFinite(body.positionSec) ||
      body.positionSec < 0 || body.positionSec > 43200) {
    return NextResponse.json({ message: "Invalid playback position." }, { status: 400 });
  }

  const result = await prismaClient.currentStream.updateMany({
    where: { userId: host.id, streamId: body.streamId },
    data: { playing: body.playing, positionSec: body.positionSec, updatedAt: new Date() },
  });
  if (!result.count) return NextResponse.json({ message: "The track has changed. Refresh your room." }, { status: 409 });
  return NextResponse.json({ message: "Playback synced." });
}
