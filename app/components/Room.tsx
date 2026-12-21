"use client";
import { signIn, useSession } from "next-auth/react";
import { Appbar } from "./Appbar";
import StreamView from "./StreamView";

export default function Room({ host }: { host?: string }) {
  const { status, data } = useSession();
  if (status === "loading")
    return (
      <main className="room min-h-screen p-10" role="status">
        Opening room…
      </main>
    );
  if (!data?.user?.id && host) return <StreamView creatorId={host} playVideo={false}/>;
  if (!data?.user?.id)
    return (
      <div className="room min-h-screen">
        <Appbar />
        <main className="room-entry">
          <h1>{host ? "Join the queue" : "Open your room"}</h1>
          <p>
            {host
              ? "Sign in to add a YouTube link and vote on the next track."
              : "Sign in to start playback and share your queue."}
          </p>
          <button onClick={() => signIn("google", { callbackUrl: window.location.href })}>
            Continue with Google
          </button>
        </main>
      </div>
    );
  return <StreamView key={host || data.user.id} creatorId={host || data.user.id} playVideo={!host} />;
}
