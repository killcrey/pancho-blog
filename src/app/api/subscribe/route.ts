import { createHash } from "node:crypto";
import { after } from "next/server";
import { welcomeEmail } from "@/lib/welcomeEmail";

// Forwards blog signups to the main site's function, which adds them to the
// shared Resend audience. Server-side because that function sends no CORS.
const ENDPOINT =
  "https://theinvisiblepanchos.com/.netlify/functions/add-comms-contact";

// The shared "The Invisible Panchos" list (an id, not a secret).
const CONTACTS = "https://api.resend.com/audiences/ec61f6e7-6a07-476f-b7ce-d88df251a8ff/contacts";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 5;
// Per server instance only: slows abuse, is not a hard guarantee.
const hits = new Map<string, number[]>();

function limited(ip: string) {
  const now = Date.now();
  if (hits.size > 1000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

// Without RESEND_API_KEY signups still work; they just get no welcome email.
// Only a clear "not found" counts as new: any other answer sends nothing.
async function isNewContact(key: string, email: string) {
  const res = await fetch(`${CONTACTS}/${encodeURIComponent(email)}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  return res.status === 404;
}

async function sendWelcome(key: string, email: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // Two signups at once still produce one email.
      "Idempotency-Key": `welcome-${createHash("sha256").update(email.toLowerCase()).digest("hex")}`,
    },
    body: JSON.stringify({ ...welcomeEmail, to: email }),
  });
  if (!res.ok) console.error("Welcome email refused", res.status);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";

  if (body?.website) return Response.json({ ok: true });
  if (email.length > 254 || !EMAIL.test(email)) {
    return Response.json({ ok: false }, { status: 400 });
  }
  const ip =
    request.headers.get("x-nf-client-connection-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0] ??
    "unknown";
  if (limited(ip)) return Response.json({ ok: false }, { status: 429 });

  const key = process.env.RESEND_API_KEY;
  // Checked before adding, so signing up twice doesn't send it twice.
  const isNew = key ? await isNewContact(key, email).catch(() => false) : false;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (res.ok && key && isNew) {
      // Sent after the reply, so response time doesn't reveal who is listed
      // and a failed email can't fail the signup.
      after(() =>
        sendWelcome(key, email).catch((err) =>
          console.error("Welcome email failed", err),
        ),
      );
    }
    return Response.json({ ok: res.ok }, { status: res.ok ? 200 : 502 });
  } catch {
    return Response.json({ ok: false }, { status: 502 });
  }
}
