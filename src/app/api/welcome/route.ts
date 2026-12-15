// Sends the welcome email. The visitor's browser adds the address to the list
// (main site function); this only emails addresses that were added just now,
// so it can't be used to mail anyone already on the list or not on it.
import { createHash } from "node:crypto";
import { after } from "next/server";
import { welcomeEmail } from "@/lib/welcomeEmail";

// The shared "The Invisible Panchos" list (an id, not a secret).
const CONTACTS = "https://api.resend.com/audiences/ec61f6e7-6a07-476f-b7ce-d88df251a8ff/contacts";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FRESH_MS = 10 * 60 * 1000;
const LIMIT = 5; // per visitor per FRESH_MS
// Per server instance only: slows abuse of the Resend key, not a guarantee.
const hits = new Map<string, number[]>();

function limited(ip: string) {
  const now = Date.now();
  if (hits.size > 1000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < FRESH_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

async function welcomeIfNew(key: string, email: string) {
  const auth = { Authorization: `Bearer ${key}` };
  const found = await fetch(`${CONTACTS}/${encodeURIComponent(email)}`, {
    headers: auth,
  });
  if (!found.ok) return;
  const contact = await found.json();
  // Resend writes "2026-01-01 10:00:00.000000+00".
  const added = Date.parse(
    String(contact.created_at).replace(" ", "T").replace(/\+00$/, "Z"),
  );
  if (contact.unsubscribed || !(Date.now() - added < FRESH_MS)) return;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      ...auth,
      "Content-Type": "application/json",
      // Asking twice still produces one email.
      "Idempotency-Key": `welcome-${createHash("sha256").update(email.toLowerCase()).digest("hex")}`,
    },
    body: JSON.stringify({ ...welcomeEmail, to: email }),
  });
  if (!res.ok) console.error("Welcome email refused", res.status);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (email.length > 254 || !EMAIL.test(email)) {
    return Response.json({ ok: false }, { status: 400 });
  }

  const ip =
    request.headers.get("x-nf-client-connection-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0] ??
    "unknown";
  if (limited(ip)) return Response.json({ ok: false }, { status: 429 });

  const key = process.env.RESEND_API_KEY;
  // Same reply either way, sent first, so it says nothing about the list.
  if (key) {
    after(() =>
      welcomeIfNew(key, email).catch((err) =>
        console.error("Welcome email failed", err),
      ),
    );
  }
  return Response.json({ ok: true });
}
