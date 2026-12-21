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
            Share your room. Listeners add YouTube links and vote songs up the queue. You control
            playback.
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
              />
              <button>Join</button>
            </form>
            {invalid && <span role="alert">Use the link from Share in your host’s room.</span>}
          </details>
        </div>
        <div className="record" aria-hidden="true">
          <b>MUZY</b>
        </div>
      </main>
    </div>
  );
}
