import { submitTrack, RoomError } from "@/app/lib/room-policy";
import { prismaClient } from "@/app/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { YT_REGEX } from "@/app/lib/utils";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth";

const CreateStreamSchema = z.object({
    creatorId: z.string(),
    url: z.string()
});



// Helper function to extract video ID from various YouTube URL formats
function extractVideoId(url: string): string | null {
    const patterns = [
        /(?:youtube\.com\/watch\?v=)([^&\s]+)/,
        /(?:youtu\.be\/)([^\?\s]+)/,
        /(?:youtube\.com\/embed\/)([^\?\s]+)/,
        /(?:youtube\.com\/v\/)([^\?\s]+)/
    ];

    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// Fetch video details using YouTube oEmbed API
async function getYouTubeVideoDetails(videoId: string) {
    try {
        const oEmbedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
        const response = await fetch(oEmbedUrl,{signal:AbortSignal.timeout(5000)});

        if (!response.ok) {
            throw new Error("Video not found or unavailable");
        }

        const data = await response.json();

        return {
            title: data.title || "Unknown Title",
            // YouTube thumbnail URLs follow a predictable pattern
            smallImg: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
            bigImg: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
        };
    } catch (error) {
        // Fallback: try hqdefault if maxresdefault doesn't exist
        return {
            title: "Unknown Title",
            smallImg: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
            bigImg: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
        };
    }
}

export async function POST(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        const user = await prismaClient.user.findFirst({
            where: {
                email: session?.user?.email ?? ""
            }
        });

        if (!user) {
            return NextResponse.json({
                message: "Unauthenticated"
            }, {
                status: 403
            });
        }

        const data = CreateStreamSchema.parse(await req.json());

        if (!data.url.trim()) {
            return NextResponse.json({
                message: "YouTube link cannot be empty"
            }, {
                status: 400
            });
        }

        const isYt = data.url.match(YT_REGEX)
        if (!isYt) {
            return NextResponse.json({
                message: "Invalid YouTube URL format"
            }, {
                status: 400
            });
        }

        const extractedId = extractVideoId(data.url);
        if (!extractedId) {
            return NextResponse.json({
                message: "Could not extract video ID from URL"
            }, {
                status: 400
            });
        }

        const videoDetails = await getYouTubeVideoDetails(extractedId);

        const stream = await submitTrack(data.creatorId,user.id,{url:data.url,extractedId,...videoDetails});

        return NextResponse.json({
            ...stream,
            hasUpvoted: false,
            upvotes: 0
        });
    } catch(e) {
        if(e instanceof RoomError)return NextResponse.json({message:e.message},{status:e.status});
        console.error(e);
        return NextResponse.json({
            message: "Error while adding a stream"
        }, {
            status: 500
        });
    }
}

export async function GET(req: NextRequest) {
    const creatorId = req.nextUrl.searchParams.get("creatorId");
    const session = await getServerSession(authOptions);
    const user = await prismaClient.user.findFirst({
        where: {
            email: session?.user?.email ?? ""
        }
    });

    if (!creatorId) {
        return NextResponse.json({
            message: "Error"
        }, {
            status: 411
        })
    }

    const host = await prismaClient.user.findUnique({where:{id:creatorId},select:{id:true}})
    if(!host) return NextResponse.json({message:"Room unavailable"},{status:404})
    const [streams, activeStream] = await prismaClient.$transaction([
        prismaClient.stream.findMany({
            where: {
                userId: creatorId,
                played: false, active: true
            },
            orderBy: [{createAt:"asc"},{id:"asc"}],
            include: {
                _count: {
                    select: {
                        upvotes: true,
                        downvotes: true
                    }
                },
                upvotes: {
                    where: {
                        userId: user?.id ?? "__anonymous__"
                    }
                },
                downvotes: { where: { userId: user?.id ?? "__anonymous__" } }
            }
        }),
        prismaClient.currentStream.findFirst({
            where: {
                userId: creatorId
            },
            include: {
                stream: true
            }
        })
    ], {isolationLevel:"RepeatableRead"});

    const isCreator = user?.id === creatorId;

    return NextResponse.json({
        streams: streams.map(({_count, upvotes, downvotes, ...rest}) => ({
            ...rest,
            upvotes: _count.upvotes,
            downvotes: _count.downvotes,
            score: _count.upvotes - _count.downvotes,
            vote: upvotes.length ? "up" : downvotes.length ? "down" : "none"
        })),
        activeStream,
        serverNow: new Date().toISOString(),
        creatorId,
        isCreator
    });
}
