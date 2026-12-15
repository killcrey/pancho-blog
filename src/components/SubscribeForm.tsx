"use client";

import { useState } from "react";

// Called from the browser so each visitor gets their own rate limit.
const LIST =
  "https://theinvisiblepanchos.com/.netlify/functions/add-comms-contact";

export function SubscribeForm() {
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      const res = await fetch(LIST, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // "website" is the main site's name for the bot trap.
        body: JSON.stringify({ email, source: "blog", website: trap }),
      });
      if (res.ok && !trap) {
        // Not awaited: a slow or failed email doesn't undo the signup.
        fetch("/api/welcome", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
          keepalive: true,
        }).catch(() => {});
      }
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return <p className="signup-note">You&apos;re subscribed.</p>;
  }

  return (
    <form onSubmit={submit}>
      <div className="signup">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          aria-label="Your email"
        />
        {/* Bot trap: people never see or fill this. */}
        <input
          type="text"
          name="hp_leave_blank"
          data-1p-ignore
          data-lpignore="true"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="trap"
        />
        <button type="submit" className="cta" disabled={state === "busy"}>
          {state === "busy" ? "Sending…" : "Subscribe"}
        </button>
      </div>
      {state === "error" && (
        <p className="signup-note" role="alert">
          That didn&apos;t go through. Check the address and try again.
        </p>
      )}
    </form>
  );
}
