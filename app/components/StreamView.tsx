"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown, ChevronUp, Copy, Play, Radio, Trash2, X } from "lucide-react";
import YouTubePlayer from "youtube-player";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { Appbar } from "./Appbar";
import { RoomSettings } from "./RoomSettings";
import { YT_REGEX } from "../lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

type Vote = "up" | "down" | "none";
type Video = {
  id: string; extractedId: string; title: string; smallImg: string; bigImg: string;
  addedBy?: string; createAt: string; upvotes: number; downvotes?: number;
  score?: number; vote?: Vote; haveUpvoted?: boolean;
};
type Playback = { playing: boolean; positionSec: number; updatedAt: string; serverNow: string; receivedAt: number };
const pollMs = 4000;
const order = (a: Video, b: Video) => (b.score ?? b.upvotes) - (a.score ?? a.upvotes) ||
  a.createAt.localeCompare(b.createAt) || a.id.localeCompare(b.id);

export default function StreamView({ creatorId, playVideo: isHost }: { creatorId: string; playVideo: boolean }) {
  const [queue, setQueue] = useState<Video[]>([]);
  const [currentVideo, setCurrentVideo] = useState<Video | null>(null);
  const [sync, setSync] = useState<Playback | null>(null);
  const [inputLink, setInputLink] = useState("");
  const [roomState, setRoomState] = useState<"loading" | "ready" | "missing" | "offline">("loading");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [listening, setListening] = useState(false);
  const [playerStatus, setPlayerStatus] = useState("Ready");
  const [isCreator, setIsCreator] = useState(false);
  const reduced = useReducedMotion();
  const playerMount = useRef<HTMLDivElement>(null);
  const player = useRef<ReturnType<typeof YouTubePlayer> | null>(null);
  const latestRequest = useRef(0);
  const changingVote = useRef(false);
  const changingTrack = useRef(false);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const refresh = useCallback(async () => {
    if (changingVote.current || changingTrack.current) return;
    const request = ++latestRequest.current;
    try {
      const response = await fetch(`/api/streams?creatorId=${encodeURIComponent(creatorId)}`, { cache: "no-store" });
      if (request !== latestRequest.current) return;
      if (response.status === 404) { setRoomState("missing"); return; }
      if (!response.ok) throw new Error("Room unavailable");
      const data = await response.json();
      if (request !== latestRequest.current) return;
      setQueue((data.streams as Video[]).sort(order));
      setCurrentVideo(data.activeStream?.stream ?? null);
      setIsCreator(Boolean(data.isCreator));
      setSync(data.activeStream?.stream ? {
        playing: Boolean(data.activeStream.playing),
        positionSec: data.activeStream.positionSec ?? 0,
        updatedAt: data.activeStream.updatedAt,
        serverNow: data.serverNow,
        receivedAt: performance.now(),
      } : null);
      setRoomState("ready");
      setNotice((old) => old === "Connection lost. Retrying…" ? "" : old);
    } catch {
      if (request === latestRequest.current) {
        setRoomState((old) => old === "ready" ? old : "offline");
        setNotice("Connection lost. Retrying…");
      }
    }
  }, [creatorId]);

  useEffect(() => {
    queueMicrotask(() => void refresh());
    const timer = window.setInterval(refresh, pollMs);
    window.addEventListener("online", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("online", refresh); };
  }, [refresh]);

  const playNext = useCallback(async () => {
    if (changingTrack.current) return;
    changingTrack.current = true;
    latestRequest.current++;
    setAdvancing(true);
    try {
      const response = await fetch("/api/streams/next", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commandId: crypto.randomUUID(), expected: currentVideo?.id ?? null }),
      });
      const data = await response.json();
      if (!response.ok && response.status !== 409) throw new Error(data.message || "Could not start the next track.");
      if (response.status === 409) setNotice("The track changed in another tab. Queue refreshed.");
      else setNotice("Next track started for everyone in the room.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not start the next track.");
    } finally {
      changingTrack.current = false;
      await refresh();
      setAdvancing(false);
    }
  }, [currentVideo?.id, refresh]);

  const publishPlayback = useCallback(async (playing: boolean, positionSec: number) => {
    if (!currentVideo) return;
    try {
      const response = await fetch("/api/streams/playback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streamId: currentVideo.id, playing, positionSec }),
      });
      if (!response.ok) throw new Error();
    } catch {
      setNotice("Playback could not sync. Check your connection, then try again.");
    }
  }, [currentVideo?.id]);

  useEffect(() => {
    if (!currentVideo || (!isHost && !listening) || !playerMount.current) return;
    const mount = document.createElement("div");
    playerMount.current.replaceChildren(mount);
    const instance = YouTubePlayer(mount, { width: "100%", height: "100%", playerVars: { playsinline: 1 } });
    player.current = instance;
    setPlayerStatus("Loading video");
    void instance.loadVideoById(currentVideo.extractedId);
    instance.on("ready", () => {
      if (isHost || sync?.playing) void instance.playVideo();
    });
    instance.on("stateChange", async (event: { data: number }) => {
      setPlayerStatus(({ 0: "Ended", 1: "Playing", 2: "Paused", 3: "Buffering" } as Record<number, string>)[event.data] ?? "Ready");
      if (!isHost) return;
      if (event.data === 0) { void playNext(); return; }
      if (event.data === 1 || event.data === 2) {
        const seconds = await instance.getCurrentTime().catch(() => 0);
        void publishPlayback(event.data === 1, seconds);
      }
    });
    return () => { player.current = null; void instance.destroy(); };
  // Mount only when the selected video or listener opt-in changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVideo?.id, isHost, listening]);

  useEffect(() => {
    if (isHost || !listening || !sync || !player.current) return;
    const expected = sync.positionSec + (sync.playing ?
      (Date.parse(sync.serverNow) - Date.parse(sync.updatedAt)) / 1000 +
      (performance.now() - sync.receivedAt) / 1000 : 0);
    const instance = player.current;
    void (async () => {
      const actual = await instance.getCurrentTime().catch(() => 0);
      if (Math.abs(actual - expected) > 2) await instance.seekTo(Math.max(0, expected), true);
      if (sync.playing) await instance.playVideo(); else await instance.pauseVideo();
    })().catch(() => setNotice("Press play in the video to enable playback on this device."));
  }, [sync, listening, isHost]);

  useEffect(() => {
    if (!isHost || !currentVideo) return;
    const timer = window.setInterval(async () => {
      if (!player.current) return;
      try {
        if (await player.current.getPlayerState() === 1)
          await publishPlayback(true, await player.current.getCurrentTime());
      } catch { /* the player may be remounting */ }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [isHost, currentVideo?.id, publishPlayback]);

  async function addTrack(event: React.FormEvent) {
    event.preventDefault();
    if (!inputLink.trim()) { setNotice("Paste a YouTube link to add a track."); return; }
    if (!YT_REGEX.test(inputLink)) { setNotice("That is not a YouTube video link. Copy the video URL and try again."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/streams", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ creatorId, url: inputLink }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Track could not be added.");
      setInputLink(""); setNotice("Track added. Everyone in the room can vote on it.");
      await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Track could not be added."); }
    finally { setBusy(false); }
  }

  async function vote(video: Video, direction: Vote) {
    if (changingVote.current) { setNotice("Your previous vote is saving. Try again in a moment."); return; }
    changingVote.current = true; latestRequest.current++;
    const before = video.vote ?? (video.haveUpvoted ? "up" : "none");
    const next = before === direction ? "none" : direction;
    const delta = (next === "up" ? 1 : next === "down" ? -1 : 0) - (before === "up" ? 1 : before === "down" ? -1 : 0);
    setQueue((items) => items.map((item) => item.id === video.id ? { ...item, vote: next, score: (item.score ?? item.upvotes) + delta } : item).sort(order));
    try {
      const response = await fetch(`/api/streams/${next === "none" ? "unvote" : next === "up" ? "upvote" : "downvote"}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ streamId: video.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Vote could not be saved.");
      setQueue((items) => items.map((item) => item.id === video.id ? { ...item, ...data } : item).sort(order));
      setNotice(next === "none" ? "Vote removed." : next === "up" ? "Upvote saved." : "Downvote saved.");
    } catch (error) {
      setQueue((items) => items.map((item) => item.id === video.id ? video : item).sort(order));
      setNotice(error instanceof Error ? error.message : "Vote could not be saved.");
    } finally { changingVote.current = false; void refresh(); }
  }

  async function share() {
    const link = `${location.origin}/creator/${creatorId}`;
    try { await navigator.clipboard.writeText(link); setNotice("Room link copied. Send it to your listeners."); }
    catch { setNotice(`Copy this room link: ${link}`); }
  }

  async function emptyQueue() {
    try {
      const response = await fetch("/api/streams/empty-queue", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Queue could not be emptied.");
      setConfirmEmpty(false); setNotice("Upcoming tracks cleared."); await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Queue could not be emptied."); }
  }

  async function removeTrack(id: string) {
    try {
      const response = await fetch(`/api/streams/remove?streamId=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Track could not be removed.");
      setNotice("Track removed from the queue."); await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Track could not be removed."); }
  }

  if (roomState !== "ready") return <div className="room min-h-screen"><Appbar /><main className="room-entry">
    <h1>{roomState === "loading" ? "Opening room…" : roomState === "missing" ? "Room not found" : "Room unavailable"}</h1>
    <p>{roomState === "missing" ? "Ask the host for a fresh room link." : roomState === "offline" ? "Check your connection and try again." : "Getting the queue ready."}</p>
    {roomState === "offline" && <button onClick={refresh}>Try again</button>}
    {roomState === "missing" && <Link href="/">Return to Muzy</Link>}
  </main></div>;

  const featured = currentVideo ?? queue[0];
  const showPlayer = Boolean(currentVideo && (isHost || listening));
  return <div className="room min-h-screen"><Appbar />
    <main className="room-shell">
      <header className="room-heading"><div><p className="room-eyebrow"><Radio size={16} /> {isHost ? "Your room" : "Listening room"}</p>
        <h1>{isHost ? "Make it a shared set." : "The queue is yours to shape."}</h1>
        <p>{isHost ? "Add a track, share the link, then start the top pick." : "Vote, add a track, and join playback when the host starts."}</p></div>
        <button className="glass-action" onClick={share}><Copy size={16} /> Share room</button></header>
      {notice && <p className="room-notice" role="alert">{notice}</p>}
      <section className="theater" aria-label="Room player">
        <div className="theater-screen">
          {featured ? <>
            {showPlayer ? <div ref={playerMount} className="theater-video" /> : <img src={featured.bigImg || featured.smallImg} alt="" className="theater-art" onError={(event) => { if (event.currentTarget.src !== featured.smallImg) event.currentTarget.src = featured.smallImg; else event.currentTarget.style.display = "none"; }} />}
            {!showPlayer && <div className="theater-overlay"><span>{currentVideo ? "Now playing" : "Top of queue"}</span>
              <strong>{featured.title}</strong>
              {currentVideo && !isHost && <button onClick={() => setListening(true)} className="theater-primary"><Play size={18} /> Join playback</button>}
              {!currentVideo && isHost && <button disabled={advancing} onClick={playNext} className="theater-primary"><Play size={18} /> Play top track</button>}
              {!currentVideo && !isHost && <p>Waiting for the host to press play.</p>}
            </div>}
          </> : <div className="theater-empty"><div className="empty-disc" aria-hidden="true" /><h2>The room is quiet.</h2><p>Add a YouTube link below to build the first queue.</p></div>}
        </div>
        <div className="theater-meta"><div><span>{currentVideo ? "Now playing" : featured ? "Ready to play" : "No track yet"}</span>
          <h2>{featured?.title ?? "Your next shared listen starts here"}</h2>
          {currentVideo && <p role="status">{isHost ? playerStatus : listening ? `${sync?.playing ? "Synced playback" : "Paused by host"} · If audio does not start, press play in the video.` : "Join playback to hear this track."}</p>}
        </div><div className="theater-controls">
          {isHost && currentVideo && <button disabled={advancing || !queue.length} onClick={playNext} className="glass-action"><Play size={16} /> {advancing ? "Starting…" : "Play next"}</button>}
          {!isHost && listening && <button className="glass-action" onClick={() => setListening(false)}>Leave playback</button>}
        </div></div>
      </section>
      <div className="room-lower"><section className="queue-section"><div className="section-heading"><div><h2>Up next</h2><p>{queue.length ? "Votes move tracks up or down for everyone." : "No upcoming tracks. Add one to get started."}</p></div>
          {isCreator && queue.length > 0 && <button className="quiet-action" onClick={() => setConfirmEmpty(true)}><Trash2 size={16} /> Clear queue</button>}</div>
          {queue.length > 0 && <ol className="queue-list">{queue.map((video, index) => <motion.li key={video.id} layout={reduced ? false : "position"} transition={{ duration: .2 }} className={index === 0 ? "queue-track queue-leader" : "queue-track"}>
            <span className="queue-rank">{String(index + 1).padStart(2, "0")}</span><img src={video.smallImg} alt="" />
            <div className="queue-description"><h3>{video.title}</h3><p>{video.addedBy === creatorId ? "Added by host" : "Added by a listener"}</p></div>
            <div className="vote-controls" aria-label={`Vote on ${video.title}`}>
              <button aria-label={`Upvote ${video.title}`} aria-pressed={video.vote === "up" || (!video.vote && video.haveUpvoted)} onClick={() => vote(video, "up")}><ChevronUp size={18} /></button>
              <span aria-label={`Score ${video.score ?? video.upvotes}`}>{video.score ?? video.upvotes}</span>
              <button aria-label={`Downvote ${video.title}`} aria-pressed={video.vote === "down"} onClick={() => vote(video, "down")}><ChevronDown size={18} /></button>
            </div>{isCreator && <button className="remove-track" aria-label={`Remove ${video.title}`} onClick={() => removeTrack(video.id)}><X size={17} /></button>}
          </motion.li>)}</ol>}</section>
        <aside className="room-aside"><GlassCard material="tinted" className="room-glass-card rounded-3xl bg-[#292236] p-6"><h2>Add a track</h2><p>Paste a YouTube video. The room will see it in the queue.</p>
          <form onSubmit={addTrack}><label htmlFor="youtube-link">YouTube video link</label><input id="youtube-link" value={inputLink} onChange={(event) => setInputLink(event.target.value)} placeholder="https://youtube.com/watch?v=…" />
            <button disabled={busy} className="theater-primary">{busy ? "Adding…" : "Add to queue"}</button></form></GlassCard>
          <RoomSettings hostId={creatorId} /></aside></div>
    </main>
    <Dialog open={confirmEmpty} onOpenChange={setConfirmEmpty}><DialogContent><DialogHeader><DialogTitle>Clear upcoming tracks?</DialogTitle>
      <DialogDescription>This removes every track waiting in the queue. The current video keeps playing.</DialogDescription></DialogHeader><DialogFooter>
        <button onClick={() => setConfirmEmpty(false)}>Keep queue</button><button onClick={emptyQueue}>Clear queue</button>
      </DialogFooter></DialogContent></Dialog>
  </div>;
}
