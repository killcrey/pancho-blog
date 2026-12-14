"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { revalidatePublicPages } from "@/app/actions";
import { AudioPlayer } from "@/components/AudioPlayer";
import {
  VoiceRecorder,
  clockText,
  uploadTake,
  type Take,
} from "@/components/VoiceRecorder";

export function MemoRecorder({ userId }: { userId: string }) {
  const router = useRouter();
  const [take, setTake] = useState<Take | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (take) URL.revokeObjectURL(take.url);
    };
  }, [take]);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!take) return;
    setSaving(true);
    setError("");

    const supabase = createClient();
    let uploaded: { path: string; url: string };
    try {
      uploaded = await uploadTake(supabase, userId, take);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setSaving(false);
      return;
    }

    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const { error: saveError } = await supabase.from("posts").insert({
      title: title.trim(),
      slug: `${base || "memo"}-${crypto.randomUUID().slice(0, 6)}`,
      content: "",
      images: [],
      audio_url: uploaded.url,
      author: author.trim() || null,
      is_published: true,
      user_id: userId,
    });
    if (saveError) {
      await supabase.storage.from("blog-media").remove([uploaded.path]);
      setError(saveError.message);
      setSaving(false);
      return;
    }

    await revalidatePublicPages();
    router.push("/admin");
    router.refresh();
  }

  const field =
    "w-full rounded border border-border bg-panel-2 px-3 py-3 text-base text-fg outline-none focus:border-gold";

  return (
    <div className="space-y-4 text-center">
      {!take && <VoiceRecorder onDone={setTake} />}

      {take && (
        <form onSubmit={publish} className="space-y-3">
          <p className="text-muted">Listen back, name it, publish.</p>
          <AudioPlayer
            key={take.url}
            src={take.url}
            label="your recording"
            seconds={take.seconds}
          />
          <p className="text-sm text-muted">
            {clockText(take.seconds)},{" "}
            {Math.max(1, Math.round(take.blob.size / 1024))} KB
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
            onClick={() => setTake(null)}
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
