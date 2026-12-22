"use client";
import { Appbar } from "./components/Appbar";
import { signIn, useSession } from "next-auth/react";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LandingPage() {
  const { status } = useSession();
  const router = useRouter();
  const [invalid, setInvalid] = useState(false);
  return (
    <div className="room min-h-screen">
      <Appbar />
      <main className="stage">
        <div>
          <h1>
            Let the room
            <br />
            pick the <em>next track.</em>
          </h1>
          <p>
            Start a room, send the link, and let friends shape the queue. Their votes choose what
            rises; you decide when to press play.
          </p>
          <button
            disabled={status === "loading"}
            onClick={() =>
              status === "authenticated"
                ? router.push("/dashboard")
                : signIn("google", { callbackUrl: "/dashboard" })
            }
          >
            {status === "authenticated" ? "Open your room" : "Sign in to host"}
          </button>
          <a href="/demo" className="demo-link">Try a sample queue</a>
          <details className="join-room">
            <summary>Have a room link?</summary>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  const url = new URL(
                    String(new FormData(event.currentTarget).get("room")).trim(),
                    window.location.origin,
                  );
                  if (
                    url.origin === location.origin &&
                    /^\/creator\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname)
                  ) {
                    router.push(url.pathname);
                    return;
                  }
                } catch {
                  /* invalid link */
                }
                setInvalid(true);
              }}
            >
              <input
                required
                aria-label="Room link"
                name="room"
                placeholder="Paste the host’s room link"
                onChange={() => setInvalid(false)}
              />
              <button>Join</button>
            </form>
            {invalid && <span className="join-error" role="alert">That room link does not look right. Ask the host to copy it with Share room.</span>}
          </details>
        </div>
        <div className="record" aria-hidden="true">
          <b>MUZY</b>
        </div>
      </main>
      <section className="landing-journey" aria-label="How Muzy works">
        <div><span>1</span><h2>Host a room</h2><p>Sign in with Google and open your listening room.</p></div>
        <div><span>2</span><h2>Invite listeners</h2><p>Copy the room link. Friends can browse without signing in, then sign in to add and vote.</p></div>
        <div><span>3</span><h2>Start the set</h2><p>Play the top pick. Everyone chooses Join playback to watch in sync.</p></div>
      </section>
    </div>
  );
}
