"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

const tracks = ["Midnight train", "Paper lanterns", "Sunday radio", "The last ferry"];

export default function QueueDemo() {
  const [paused,setPaused]=useState(false);
  const [votes, setVotes] = useState<number[]>([]);
  const [played, setPlayed] = useState<number[]>([]);
  const reduced = useReducedMotion();
  const queue = tracks
    .map((title, id) => ({ title, id, count: (id < 2 ? 3 : 2) + Number(votes.includes(id)) }))
    .filter(track => !played.includes(track.id))
    .sort((a, b) => b.count - a.count || a.id - b.id);

  return (
    <main className="room min-h-screen px-5 py-12">
      <div className="mx-auto max-w-xl">
        <Link href="/" className="text-[#bea2ff]">← Muzy</Link>
        <h1 className="mt-8 text-4xl font-bold">Sample queue</h1>
        <p className="my-4 text-gray-300">Vote as a listener, then advance the queue as host. This silent demo runs in your browser.</p>
        <p role="status" className="border-y border-white/20 py-5 text-xl text-[#71dfb2]">
          {played.length ? "Selected · " + tracks[played[played.length - 1]] : "Next up · " + queue[0].title}
        </p>
        <section className="my-6 border-y border-white/20 py-4"><h2 className="font-bold">Sample host controls</h2><p className="my-2 text-gray-300">{paused?"Submissions paused. Listeners can still vote.":"Submissions open · 3 pending tracks per listener."}</p><button aria-pressed={paused} className="underline" onClick={()=>setPaused(!paused)}>{paused?"Resume submissions":"Pause submissions"}</button></section>
        <ol className="mb-8">
          {queue.map(({title, id, count}, index) => (
            <motion.li key={id} layout={reduced ? false : "position"} transition={{duration:0.16}}
              className="flex items-center justify-between gap-3 border-b border-white/15 py-4">
              <span>{index + 1}. {title}</span>
              <button aria-pressed={votes.includes(id)} aria-label={"Vote for " + title}
                onClick={() => setVotes(current => current.includes(id) ? current.filter(v => v !== id) : [...current,id])}
                className="rounded-lg border border-white/20 px-4 py-2">↑ {count}</button>
            </motion.li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-6">
          {queue.length>0 && <button className="rounded-full bg-[#bea2ff] px-6 py-3 font-bold text-[#15131c]"
            onClick={() => setPlayed([...played,queue[0].id])}>Advance queue</button>}
          <button onClick={() => {setPlayed([]);setVotes([]);setPaused(false)}} className="underline">Reset demo</button>
          <Link href="/dashboard">Host a room →</Link>
        </div>
      </div>
    </main>
  );
}
