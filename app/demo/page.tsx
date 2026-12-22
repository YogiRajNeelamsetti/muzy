"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown, ChevronUp, Play, RotateCcw } from "lucide-react";

const tracks = ["Midnight train", "Paper lanterns", "Sunday radio", "The last ferry"];
type Vote = "up" | "down" | "none";

export default function QueueDemo() {
  const [paused, setPaused] = useState(false);
  const [votes, setVotes] = useState<Record<number, Vote>>({});
  const [played, setPlayed] = useState<number[]>([]);
  const [notice, setNotice] = useState("");
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const queue = tracks.map((title, id) => ({ title, id, score: (id < 2 ? 3 : 2) +
    (votes[id] === "up" ? 1 : votes[id] === "down" ? -1 : 0) }))
    .filter((track) => !played.includes(track.id))
    .sort((a, b) => b.score - a.score || a.id - b.id);
  const current = played.length ? tracks[played[played.length - 1]] : null;
  const featured = current ?? queue[0]?.title;

  function vote(id: number, direction: Vote) {
    const next = votes[id] === direction ? "none" : direction;
    setVotes((old) => ({ ...old, [id]: next }));
    setNotice(next === "none" ? "Vote removed." : `${next === "up" ? "Upvote" : "Downvote"} saved. The queue reordered.`);
  }

  return <main className="room min-h-screen">
    <div className="demo-shell"><nav className="demo-nav"><Link href="/">← Muzy</Link><Link href="/dashboard" className="glass-action">Host a room</Link></nav>
      <header className="room-heading"><div><p className="room-eyebrow">A silent preview</p><h1>Try the room.</h1>
        <p>Vote as a listener, then advance the top track as host. Your real room works the same way.</p></div></header>
      {notice && <p role="alert" className="room-notice">{notice}</p>}
      <section className="theater" aria-label="Sample player"><div className="theater-screen demo-screen">
        <div className="demo-record" aria-hidden="true"><span>MUZY</span></div>
        <div className="theater-overlay"><span>{current ? "Now playing in this sample" : "Top of queue"}</span>
          <strong>{featured ?? "The queue is empty"}</strong>
          <p>This sample is silent. A real room plays the YouTube video here for listeners who join playback.</p>
          {queue.length > 0 && <button className="theater-primary" onClick={() => { setPlayed((old) => [...old, queue[0].id]); setNotice("The host started the next track."); }}><Play size={18} /> Advance queue</button>}
        </div></div><div className="theater-meta"><div><span>Room state</span><h2>{current ? `Selected · ${current}` : `Next up · ${queue[0]?.title ?? "No tracks"}`}</h2></div>
        <button className="glass-action" onClick={() => { setPlayed([]); setVotes({}); setPaused(false); setNotice("Sample queue reset."); }}><RotateCcw size={16} /> Reset demo</button></div></section>
      <div className="room-lower"><section className="queue-section"><div className="section-heading"><div><h2>Upcoming tracks</h2><p>Upvotes lift a track. Downvotes move it lower. Tap again to remove your vote.</p></div></div>
        <ol className="queue-list">{queue.map(({ title, id, score }, index) => <motion.li key={id} layout={reduced ? false : "position"} transition={{ duration: .2 }} className={index === 0 ? "queue-track queue-leader" : "queue-track"}>
          <span className="queue-rank">{String(index + 1).padStart(2, "0")}</span><div className="demo-track-art" aria-hidden="true" />
          <div className="queue-description"><h3>{title}</h3><p>Sample listener pick</p></div>
          <div className="vote-controls"><button aria-label={`Upvote ${title}`} aria-pressed={votes[id] === "up"} onClick={() => vote(id, "up")}><ChevronUp size={18} /></button>
            <span>{score}</span><button aria-label={`Downvote ${title}`} aria-pressed={votes[id] === "down"} onClick={() => vote(id, "down")}><ChevronDown size={18} /></button></div>
        </motion.li>)}</ol></section>
        <aside className="demo-host-controls"><h2>Sample host controls</h2><p>{paused ? "Submissions paused. Listeners can still vote." : "Submissions open. Listeners can add up to 3 pending tracks."}</p>
          <button className="glass-action" aria-pressed={paused} onClick={() => { setPaused(!paused); setNotice(paused ? "Submissions resumed." : "Submissions paused. Voting is still open."); }}>{paused ? "Resume submissions" : "Pause submissions"}</button>
          <p className="demo-cta">Ready to try it with friends?</p><Link href="/dashboard" className="theater-primary">Host a room</Link></aside></div>
    </div>
  </main>;
}
