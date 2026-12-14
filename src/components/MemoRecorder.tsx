"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { revalidatePublicPages } from "@/app/actions";
import { AudioPlayer } from "@/components/AudioPlayer";

const MAX_SECONDS = 180;
// Opus first: it honors the low bitrate. Chrome's AAC ignores it and records
// about three times larger. AAC is the fallback for phones without Opus.
const TYPES = [
  "audio/webm;codecs=opus",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
];

type Take = { blob: Blob; url: string };

export function MemoRecorder({ userId }: { userId: string }) {
  const router = useRouter();
  const recorder = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(Math.min(elapsed, MAX_SECONDS));
      if (elapsed >= MAX_SECONDS && recorder.current?.state === "recording") {
        recorder.current.stop();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      if (take) URL.revokeObjectURL(take.url);
    };
  }, [take]);

  // Release the microphone if the page is left mid-recording.
  useEffect(() => {
    return () => {
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, noiseSuppression: true },
      });
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 32000,
      });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks, {
          type: (rec.mimeType || mimeType || "audio/webm").split(";")[0],
        });
        setTake({ blob, url: URL.createObjectURL(blob) });
        setRecording(false);
      };
      recorder.current = rec;
      setTake(null);
      setSeconds(0);
      rec.start();
      setRecording(true);
    } catch {
      setError("Couldn't use the microphone. Allow it for this site, then try again.");
    }
  }

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!take) return;
    setSaving(true);
    setError("");

    const supabase = createClient();
    const id = crypto.randomUUID();
    const ext = take.blob.type === "audio/mp4" ? "m4a" : "webm";
    // The length goes in the name: recorded files often don't report it.
    const path = `${userId}/${id}-${seconds}s.${ext}`;

    const upload = await supabase.storage
      .from("blog-media")
      .upload(path, take.blob, {
        contentType: take.blob.type,
        cacheControl: "2592000",
      });
    if (upload.error) {
      setError(upload.error.message);
      setSaving(false);
      return;
    }

    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const { error: saveError } = await supabase.from("posts").insert({
      title: title.trim(),
      slug: `${base || "memo"}-${id.slice(0, 6)}`,
      content: "",
      images: [],
      audio_url: supabase.storage.from("blog-media").getPublicUrl(path).data
        .publicUrl,
      author: author.trim() || null,
      is_published: true,
      user_id: userId,
    });
    if (saveError) {
      await supabase.storage.from("blog-media").remove([path]);
      setError(saveError.message);
      setSaving(false);
      return;
    }

    await revalidatePublicPages();
    router.push("/admin");
    router.refresh();
  }

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const field =
    "w-full rounded border border-border bg-panel-2 px-3 py-3 text-base text-fg outline-none focus:border-gold";

  return (
    <div className="space-y-4 text-center">
      <p className="text-muted">
        {recording
          ? "Recording. Tap to stop."
          : take
            ? "Listen back, name it, publish."
            : "Up to 3 minutes. Tap to start."}
      </p>

      {(recording || !take) && (
        <>
          <p className="text-6xl font-bold tabular-nums">{clock}</p>
          <button
            type="button"
            onClick={recording ? stop : start}
            aria-label={recording ? "Stop recording" : "Start recording"}
            className={recording ? "rec-btn rec-on" : "rec-btn"}
          />
        </>
      )}

      {!recording && take && (
        <form onSubmit={publish} className="space-y-3">
          <AudioPlayer
            key={take.url}
            src={take.url}
            label="your recording"
            seconds={seconds}
          />
          <p className="text-sm text-muted">
            {clock}, {Math.max(1, Math.round(take.blob.size / 1024))} KB
          </p>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Memo title"
            aria-label="Memo title"
            className={field}
          />
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Your name (optional)"
            aria-label="Your name"
            className={field}
          />
          <button type="submit" disabled={saving} className="cta w-full disabled:opacity-50">
            {saving ? "Publishing…" : "Publish memo"}
          </button>
          <button
            type="button"
            onClick={() => {
              setTake(null);
              setSeconds(0);
            }}
            disabled={saving}
            className="text-muted hover:text-gold"
          >
            Record again
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
