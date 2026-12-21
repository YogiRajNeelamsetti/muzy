"use client";
import { RoomSettings } from "./RoomSettings";
import { useCallback, useState, useEffect, useRef } from "react";
import { signIn } from "next-auth/react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronUp, ChevronDown, Share2, Play, Trash2, X } from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { Appbar } from "./Appbar";
import LiteYouTubeEmbed from "react-lite-youtube-embed";
import "react-lite-youtube-embed/dist/LiteYouTubeEmbed.css";
import { YT_REGEX, extractYouTubeId } from "../lib/utils";
import YouTubePlayer from "youtube-player";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface Video {
  id: string;
  type: string;
  url: string;
  extractedId: string;
  title: string;
  smallImg: string;
  bigImg: string;
  active: boolean;
  userId: string;
  addedBy?: string;
  createAt: string;
  upvotes: number;
  haveUpvoted: boolean;
}

const REFRESH_INTERVAL_MS = 10 * 1000;

export default function StreamView({
  creatorId,
  playVideo = false,
}: {
  creatorId: string;
  playVideo: boolean;
}) {
  const [inputLink, setInputLink] = useState("");
  const [queue, setQueue] = useState<Video[]>([]);
  const [currentVideo, setCurrentVideo] = useState<Video | null>(null);
  const [loading, setLoading] = useState(false);
  const [playNextLoader, setPlayNextLoader] = useState(false);
  const videoPlayerRef = useRef<HTMLDivElement>(null);
  const [isCreator, setIsCreator] = useState(false);
  const [isEmptyQueueDialogOpen, setIsEmptyQueueDialogOpen] = useState(false);

  const reduced = useReducedMotion();
  const revision = useRef(0);
  const voting = useRef(false);
  const advancing = useRef(false);
  const [roomState, setRoomState] = useState("loading");
  const [notice, setNotice] = useState("");
  const [playback, setPlayback] = useState("Ready");
  function rank(a: Video, b: Video) {
    return (
      b.upvotes - a.upvotes ||
      a.createAt.localeCompare(b.createAt) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );
  }

  const refreshStreams = useCallback(async () => {
    if (voting.current || advancing.current) return;
    const request = ++revision.current;
    try {
      const res = await fetch("/api/streams/?creatorId=" + encodeURIComponent(creatorId), {
        cache: "no-store",
      });
      if (request !== revision.current) return;
      if (res.status === 404 || res.status === 403) {
        setRoomState(res.status === 404 ? "missing" : "expired");
        return;
      }
      if (!res.ok) throw new Error("Queue unavailable");
      const json = await res.json();
      if (request !== revision.current) return;
      setRoomState("ready");
      setQueue(json.streams.sort(rank));
      setCurrentVideo((video) => {
        if (video?.id === json.activeStream?.stream?.id) {
          return video;
        }
        return json.activeStream?.stream || null;
      });

      setNotice((previous) => (previous.startsWith("Queue refresh") ? "" : previous));
      setIsCreator(json.isCreator);
    } catch (error) {
      console.error("Error refreshing streams:", error);
      if (request === revision.current) {
        setRoomState((previous) => (previous === "ready" ? previous : "offline"));
        setNotice("Queue refresh delayed. Retrying…");
      }
    }
  }, [creatorId]);

  const playNext = useCallback(async () => {
    if (advancing.current) return;
    advancing.current = true;
    revision.current++;
    setPlayNextLoader(true);
    setNotice("");
    try {
      const response = await fetch("/api/streams/next", {
        method: "POST",
        body: JSON.stringify({ commandId: crypto.randomUUID(), expected: currentVideo?.id ?? null }),
      });
      if (!response.ok && response.status !== 409) throw new Error();
    } catch {
      setNotice("Playback couldn’t be confirmed. Refreshing the queue.");
    } finally {
      advancing.current = false;
      await refreshStreams();
      setPlayNextLoader(false);
    }
  }, [currentVideo, refreshStreams]);

  useEffect(() => {
    refreshStreams();
    const interval = setInterval(refreshStreams, REFRESH_INTERVAL_MS);
    window.addEventListener("online", refreshStreams);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", refreshStreams);
    };
  }, [refreshStreams]);

  useEffect(() => {
    if (!videoPlayerRef.current || !currentVideo) return;

    const mount = document.createElement("div");
    videoPlayerRef.current.replaceChildren(mount);
    setPlayback("Loading");
    const player = YouTubePlayer(mount, { width: "100%", height: "100%" });
    player.loadVideoById(currentVideo.extractedId);
    player.playVideo();

    const eventHandler = (event: { data: number }) => {
      setPlayback(
        ({ 0: "Ended", 1: "Playing", 2: "Paused", 3: "Buffering" } as Record<number, string>)[
          event.data
        ] ?? "Ready",
      );
      if (event.data === 0) {
        playNext();
      }
    };
    player.on("stateChange", eventHandler);

    return () => {
      player.destroy();
    };
  }, [currentVideo, playNext]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputLink.trim()) {
      toast.error("YouTube link cannot be empty");
      return;
    }
    if (!inputLink.match(YT_REGEX)) {
      toast.error("Invalid YouTube URL format");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/streams/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          creatorId,
          url: inputLink,
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "An error occurred");
      }
      await refreshStreams();
      setInputLink("");
      toast.success("Song added to queue successfully");
    } catch (error) {
      if (error instanceof Error) {
        toast.error(error.message);
      } else {
        toast.error("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (id: string, selected: boolean) => {
    if (voting.current) {
      setNotice("Saving your previous vote. Try again in a moment.");
      return;
    }
    voting.current = true;
    revision.current++;
    setNotice("");
    const before = queue.find((track) => track.id === id)!;
    function applyVote(haveUpvoted: boolean, upvotes: number) {
      setQueue((items) =>
        items.map((track) => (track.id === id ? { ...track, haveUpvoted, upvotes } : track)).sort(rank),
      );
    }
    applyVote(selected, before.upvotes + (selected ? 1 : -1));
    try {
      const response = await fetch("/api/streams/" + (selected ? "upvote" : "downvote"), {
        method: "POST",
        body: JSON.stringify({ streamId: id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Couldn’t save your vote. Please try again.");
      applyVote(result.haveUpvoted, result.upvotes);
      setNotice("");
    } catch (error) {
      applyVote(before.haveUpvoted, before.upvotes);
      setNotice(error instanceof Error ? error.message : "Couldn’t save your vote. Please try again.");
    } finally {
      voting.current = false;
      void refreshStreams();
    }
  };

  const handleShare = () => {
    const shareableLink = `${window.location.origin}/creator/${creatorId}`;
    navigator.clipboard.writeText(shareableLink).then(
      () => {
        toast.success("Link copied to clipboard!");
      },
      (err) => {
        console.error("Could not copy text: ", err);
        toast.error("Failed to copy link. Please try again.");
      },
    );
  };

  const emptyQueue = async () => {
    try {
      const res = await fetch("/api/streams/empty-queue", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message);
        refreshStreams();
        setIsEmptyQueueDialogOpen(false);
      } else {
        toast.error(data.message || "Failed to empty queue");
      }
    } catch (error) {
      console.error("Error emptying queue:", error);
      toast.error("An error occurred while emptying the queue");
    }
  };

  const removeSong = async (streamId: string) => {
    try {
      const res = await fetch(`/api/streams/remove?streamId=${streamId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        toast.success("Song removed successfully");
        refreshStreams();
      } else {
        toast.error("Failed to remove song");
      }
    } catch (error) {
      toast.error("An error occurred while removing the song");
    }
  };

  if (roomState !== "ready")
    return (
      <div className="room min-h-screen">
        <Appbar />

        <main className="room-entry">
          <h1 role="status">
            {
              {
                loading: "Loading queue…",
                missing: "Room unavailable",
                expired: "Session expired",
                offline: "Queue unavailable",
              }[roomState]
            }
          </h1>
          {roomState === "missing" && <a href="/">Try a different room link</a>}
          {roomState === "offline" && <button onClick={refreshStreams}>Try again</button>}
          {roomState === "expired" && (
            <button onClick={() => signIn("google", { callbackUrl: location.href })}>
              Sign in again
            </button>
          )}
        </main>
      </div>
    );
  return (
    <div className="flex flex-col min-h-screen room">
      <Appbar />
      <RoomSettings hostId={creatorId}/>
      <div className="flex justify-center px-4 py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 w-full max-w-7xl">
          <div className="lg:col-span-2 space-y-6 min-w-0">
            <p role="status">{notice}</p>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
              <h2 className="text-3xl font-bold text-white">Up next</h2>
              <div className="flex space-x-2">
                <Button
                  onClick={handleShare}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                >
                  <Share2 className="mr-2 h-4 w-4" /> Share
                </Button>
                {isCreator && (
                  <Button
                    disabled={!queue.length}
                    onClick={() => setIsEmptyQueueDialogOpen(true)}
                    className="bg-gray-700 hover:bg-gray-600 text-white transition-colors"
                  >
                    <Trash2 className="mr-2 h-4 w-4" /> Empty Queue
                  </Button>
                )}
              </div>
            </div>
            {queue.length === 0 ? (
              <Card className="bg-[#211e2c] border-[#393348]">
                <CardContent className="p-6">
                  <p className="text-center py-8 text-gray-400">
                    Paste a YouTube link to add the first track.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {queue.map((video) => (
                  <motion.div
                    key={video.id}
                    layout={reduced ? false : "position"}
                    transition={{ duration: 0.17 }}
                  >
                    <Card className="bg-[#211e2c] border-[#393348] hover:shadow-xl transition-shadow">
                      <CardContent className="p-4 flex items-center space-x-4">
                        <img
                          src={video.smallImg}
                          alt={`Thumbnail for ${video.title}`}
                          className="w-20 sm:w-32 aspect-video object-cover rounded-md"
                        />
                        <div className="flex-grow min-w-0 break-words">
                          <h3 className="font-semibold text-white text-lg mb-2">{video.title}</h3>
                          {video.addedBy && <p className="text-xs text-gray-300 mb-3">Added by {video.addedBy===creatorId?"Host":"Listener "+video.addedBy.slice(0,8)}</p>}
                          <div className="flex items-center space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              aria-pressed={video.haveUpvoted}
                              aria-label={"Vote for " + video.title + " · " + video.upvotes}
                              onClick={() => handleVote(video.id, !video.haveUpvoted)}
                              className="flex items-center space-x-1 bg-gray-700 text-white border-gray-600 hover:bg-gray-600 transition-colors"
                            >
                              {video.haveUpvoted ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronUp className="h-4 w-4" />
                              )}
                              <span>{video.upvotes}</span>
                            </Button>
                            {isCreator && (
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={"Remove " + video.title}
                                onClick={() => removeSong(video.id)}
                                className="bg-gray-700 hover:bg-gray-600 text-white transition-colors"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col-reverse justify-end gap-6 max-lg:order-first min-w-0">
            <Card className="bg-[#211e2c] border-[#393348]">
              <CardContent className="p-6 space-y-4">
                <h2 className="text-2xl font-bold text-white">Add a song</h2>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <Input
                    type="text"
                    aria-label="YouTube link"
                    placeholder="Paste YouTube link here"
                    value={inputLink}
                    onChange={(e) => setInputLink(e.target.value)}
                    className="bg-gray-700 text-white border-gray-600 placeholder-gray-400"
                  />
                  <Button
                    disabled={loading}
                    type="submit"
                    className="w-full bg-[#bea2ff] hover:bg-[#d1bfff] text-[#15131c] transition-colors"
                  >
                    {loading ? "Loading..." : "Add to Queue"}
                  </Button>
                </form>
                {inputLink && inputLink.match(YT_REGEX) && !loading && (
                  <div className="mt-4">
                    <LiteYouTubeEmbed title="" id={extractYouTubeId(inputLink) || ""} />
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className="bg-[#211e2c] border-[#393348]">
              <CardContent className="p-6 space-y-4">
                <h2 className="text-2xl font-bold text-white">Now playing</h2>
                {playVideo && currentVideo && (
                  <p role="status" className={playback === "Playing" ? "playing" : ""}>
                    {playback} · {currentVideo.title}
                  </p>
                )}
                {currentVideo ? (
                  <div>
                    {playVideo ? (
                      <div ref={videoPlayerRef} className="w-full aspect-video" />
                    ) : (
                      <>
                        <img
                          src={currentVideo.bigImg}
                          className="w-full aspect-video object-cover rounded-md"
                          alt={currentVideo.title}
                        />
                        <p className="mt-2 text-center font-semibold text-white">{currentVideo.title}</p>
                      </>
                    )}
                  </div>
                ) : (
                  <p className="text-center py-8 text-gray-400">No video playing</p>
                )}
                {playVideo && (
                  <Button
                    disabled={playNextLoader || !queue.length}
                    onClick={playNext}
                    className="w-full bg-[#bea2ff] hover:bg-[#d1bfff] text-[#15131c] transition-colors"
                  >
                    <Play className="mr-2 h-4 w-4" /> {playNextLoader ? "Loading..." : "Play next"}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
      />
      <Dialog open={isEmptyQueueDialogOpen} onOpenChange={setIsEmptyQueueDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Empty Queue</DialogTitle>
            <DialogDescription>
              Are you sure you want to empty the queue? This will remove all songs from the queue. This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEmptyQueueDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={emptyQueue} className="bg-red-600 hover:bg-red-700 text-white">
              Empty Queue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
