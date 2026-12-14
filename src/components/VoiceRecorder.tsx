"use client";

import { useEffect, useRef, useState } from "react";
import type { createClient } from "@/lib/supabase/client";

const MAX_SECONDS = 180;
// Opus first: it honors the low bitrate. Chrome's AAC ignores it and records
// about three times larger. AAC is the fallback for phones without Opus.
const TYPES = [
  "audio/webm;codecs=opus",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
];

export type Take = { blob: Blob; url: string; seconds: number };

export function clockText(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Uploads a recording to blog-media and returns where it lives. */
export async function uploadTake(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  take: Take,
) {
  const ext = take.blob.type === "audio/mp4" ? "m4a" : "webm";
  // The length goes in the name: recorded files often don't report it.
  const path = `${userId}/${crypto.randomUUID()}-${take.seconds}s.${ext}`;
  const { error } = await supabase.storage
    .from("blog-media")
    .upload(path, take.blob, {
      contentType: take.blob.type,
      cacheControl: "2592000",
    });
  if (error) throw error;

  const url = supabase.storage.from("blog-media").getPublicUrl(path).data
    .publicUrl;
  return { path, url };
}

/** Clock and record button; hands back the finished recording. */
export function VoiceRecorder({ onDone }: { onDone: (take: Take) => void }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(Math.min(elapsed, MAX_SECONDS));
      if (elapsed >= MAX_SECONDS) stop();
    }, 250);
    return () => clearInterval(timer);
  }, [recording]);

  // Leaving mid-recording throws the take away and releases the microphone.
  useEffect(() => {
    return () => {
      const rec = recorder.current;
      if (!rec) return;
      rec.onstop = null;
      rec.stream.getTracks().forEach((track) => track.stop());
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
      const started = Date.now();
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks, {
          type: (rec.mimeType || mimeType || "audio/webm").split(";")[0],
        });
        setRecording(false);
        onDone({
          blob,
          url: URL.createObjectURL(blob),
          seconds: Math.min(
            Math.round((Date.now() - started) / 1000),
            MAX_SECONDS,
          ),
        });
      };
      recorder.current = rec;
      setSeconds(0);
      rec.start();
      setRecording(true);
    } catch {
      setError(
        "Couldn't use the microphone. Allow it for this site, then try again.",
      );
    }
  }

  return (
    <div className="space-y-3 text-center">
      <p className="text-sm text-muted">
        {recording ? "Recording. Tap to stop." : "Up to 3 minutes. Tap to start."}
      </p>
      <p className="text-5xl font-bold tabular-nums">{clockText(seconds)}</p>
      <button
        type="button"
        onClick={recording ? stop : start}
        aria-label={recording ? "Stop recording" : "Start recording"}
        className={recording ? "rec-btn rec-on" : "rec-btn"}
      />
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
