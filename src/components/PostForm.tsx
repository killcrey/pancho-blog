"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/compressImage";
import { revalidatePublicPages } from "@/app/actions";
import type { Post } from "@/lib/types";
import { AudioPlayer } from "@/components/AudioPlayer";
import { VoiceRecorder, uploadTake, type Take } from "@/components/VoiceRecorder";

const MAX_IMAGES = 10;

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function ToolbarButton({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded border border-border px-2.5 py-1 text-xs text-fg hover:border-gold hover:text-gold"
    >
      {children}
    </button>
  );
}

type Props = {
  userId: string;
  initialPost?: Post;
};

export function PostForm({ userId, initialPost }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const isEditing = Boolean(initialPost);

  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [slug, setSlug] = useState(initialPost?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [author, setAuthor] = useState(initialPost?.author ?? "");
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [images, setImages] = useState<string[]>(initialPost?.images ?? []);
  const [imageLink, setImageLink] = useState("");
  const [audioUrl, setAudioUrl] = useState(initialPost?.audio_url ?? "");
  const [videoUrl, setVideoUrl] = useState(initialPost?.video_url ?? "");
  const [isPublished, setIsPublished] = useState(
    initialPost?.is_published ?? false,
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [dragged, setDragged] = useState<number | null>(null);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [take, setTake] = useState<Take | null>(null);

  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (take) URL.revokeObjectURL(take.url);
    };
  }, [take]);

  useEffect(() => {
    if (contentRef.current && initialPost?.content) {
      contentRef.current.innerHTML = initialPost.content;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleTitleChange(value: string) {
    setTitle(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  }

  function syncContent() {
    if (contentRef.current) {
      setContent(contentRef.current.innerHTML);
    }
  }

  function exec(command: string) {
    contentRef.current?.focus();
    document.execCommand(command);
    syncContent();
  }

  function handleInsertLink() {
    const url = window.prompt("Enter a URL:");
    if (!url) return;

    contentRef.current?.focus();
    const selection = window.getSelection();

    if (!selection || selection.isCollapsed) {
      const safeUrl = url.replace(/"/g, "&quot;");
      const safeLabel = url.replace(/</g, "&lt;");
      document.execCommand(
        "insertHTML",
        false,
        `<a href="${safeUrl}">${safeLabel}</a>`,
      );
    } else {
      document.execCommand("createLink", false, url);
    }

    syncContent();
  }

  async function uploadBlobToBlogMedia(
    blob: Blob,
    ext: string,
    contentType: string,
  ) {
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("blog-media")
      .upload(path, blob, { contentType, cacheControl: "2592000" });

    if (uploadError) {
      throw uploadError;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("blog-media").getPublicUrl(path);

    return publicUrl;
  }

  async function uploadToBlogMedia(file: File) {
    return uploadBlobToBlogMedia(
      file,
      file.name.split(".").pop() ?? "bin",
      file.type || "application/octet-stream",
    );
  }

  function addImage(url: string) {
    setImages((prev) => (prev.length >= MAX_IMAGES ? prev : [...prev, url]));
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  // The order here is the order on the page; the first is the cover.
  function moveImage(from: number, to: number) {
    setImages((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  function handleAddImageLink() {
    const url = imageLink.trim();
    if (!url) return;
    addImage(url);
    setImageLink("");
  }

  async function handleImageFileUpload(file: File) {
    setUploading(true);
    setError(null);

    try {
      const compressed = await compressImage(file);
      addImage(await uploadBlobToBlogMedia(compressed, "jpg", "image/jpeg"));
      setNotice("Image uploaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleAudioFileUpload(file: File) {
    setUploading(true);
    setError(null);

    try {
      setAudioUrl(await uploadToBlogMedia(file));
      setNotice("Audio uploaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function closeRecorder() {
    setTake(null);
    setRecorderOpen(false);
  }

  // Uploaded only once kept, so discarded takes don't use up storage.
  async function useRecording() {
    if (!take) return;
    setUploading(true);
    setError(null);

    try {
      setAudioUrl((await uploadTake(supabase, userId, take)).url);
      closeRecorder();
      setNotice("Recording added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (recorderOpen) {
      setError("Use or discard your recording first.");
      return;
    }

    // A voice memo (audio only) needs neither a photo nor text.
    if (images.length === 0 && !audioUrl) {
      setError("Add at least one image, or audio.");
      return;
    }

    const plainTextContent = content.replace(/<[^>]*>/g, "").trim();
    if (!plainTextContent && !(audioUrl && images.length === 0)) {
      setError("Content is required.");
      return;
    }

    setSaving(true);

    const payload = {
      title,
      slug,
      content,
      images,
      audio_url: audioUrl || null,
      video_url: videoUrl || null,
      author: author.trim() || null,
      is_published: isPublished,
      user_id: userId,
    };

    const { error: saveError } = isEditing
      ? await supabase.from("posts").update(payload).eq("id", initialPost!.id)
      : await supabase.from("posts").insert(payload);

    setSaving(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    await revalidatePublicPages();
    router.push("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-gold">
          Title
        </label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          className="w-full rounded border border-border bg-panel-2 px-3 py-2 text-sm text-fg outline-none focus:border-gold"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-gold">
          Slug
        </label>
        <input
          type="text"
          required
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(slugify(e.target.value));
          }}
          className="w-full rounded border border-border bg-panel-2 px-3 py-2 text-sm text-fg outline-none focus:border-gold"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-gold">
          Author (optional — since logins are sometimes shared)
        </label>
        <input
          type="text"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="e.g. KILLcRey"
          className="w-full rounded border border-border bg-panel-2 px-3 py-2 text-sm text-fg outline-none focus:border-gold"
        />
      </div>

      <div className="panel space-y-5 rounded-lg p-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-gold">
          Media
        </p>

        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-widest text-gold">
            Images ({images.length}/{MAX_IMAGES}, optional for audio posts —
            spread down the page)
          </label>

          {images.length > 1 && (
            <p className="mb-3 text-xs text-muted">
              Pictures appear on the page in this order. The first is the cover.
              Use the arrows, or drag on a computer.
            </p>
          )}

          {images.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-3">
              {images.map((url, i) => (
                <div
                  key={url + i}
                  draggable
                  onDragStart={() => setDragged(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragged !== null) moveImage(dragged, i);
                    setDragged(null);
                  }}
                  onDragEnd={() => setDragged(null)}
                  className={`w-24 cursor-move ${dragged === i ? "opacity-40" : ""}`}
                >
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Image ${i + 1}`}
                      draggable={false}
                      className="h-24 w-24 rounded border border-border object-cover"
                    />
                    <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1.5 text-[10px] text-fg">
                      {i === 0 ? "Cover" : i + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      aria-label={`Remove image ${i + 1}`}
                      className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-panel text-xs text-fg hover:border-red-400 hover:text-red-400"
                    >
                      ×
                    </button>
                  </div>
                  {images.length > 1 && (
                    <div className="mt-1 flex gap-1">
                      <button
                        type="button"
                        onClick={() => moveImage(i, i - 1)}
                        disabled={i === 0}
                        aria-label={`Move image ${i + 1} earlier`}
                        className="h-8 flex-1 rounded border border-border text-fg hover:border-gold hover:text-gold disabled:opacity-30"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(i, i + 1)}
                        disabled={i === images.length - 1}
                        aria-label={`Move image ${i + 1} later`}
                        className="h-8 flex-1 rounded border border-border text-fg hover:border-gold hover:text-gold disabled:opacity-30"
                      >
                        →
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {images.length < MAX_IMAGES && (
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFileUpload(file);
                  e.target.value = "";
                }}
                className="text-xs text-muted file:mr-3 file:rounded file:border file:border-gold file:bg-transparent file:px-3 file:py-1.5 file:text-xs file:uppercase file:tracking-widest file:text-gold hover:file:bg-gold hover:file:text-black"
              />
              <div className="flex min-w-0 flex-1 gap-2">
                <input
                  type="url"
                  value={imageLink}
                  onChange={(e) => setImageLink(e.target.value)}
                  placeholder="or paste an image URL"
                  className="min-w-0 flex-1 rounded border border-border bg-panel-2 px-3 py-1.5 text-xs text-fg outline-none focus:border-gold"
                />
                <button
                  type="button"
                  onClick={handleAddImageLink}
                  disabled={!imageLink.trim()}
                  className="shrink-0 rounded border border-gold px-3 py-1.5 text-[10px] uppercase tracking-widest text-gold hover:bg-gold hover:text-black disabled:opacity-40"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-widest text-gold">
            Audio (optional)
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept="audio/*"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAudioFileUpload(file);
                e.target.value = "";
              }}
              className="text-xs text-muted file:mr-3 file:rounded file:border file:border-gold file:bg-transparent file:px-3 file:py-1.5 file:text-xs file:uppercase file:tracking-widest file:text-gold hover:file:bg-gold hover:file:text-black"
            />
            <input
              type="url"
              value={audioUrl}
              onChange={(e) => setAudioUrl(e.target.value)}
              placeholder="or paste an audio file URL"
              className="min-w-0 flex-1 rounded border border-border bg-panel-2 px-3 py-1.5 text-xs text-fg outline-none focus:border-gold"
            />
          </div>
          {!recorderOpen && (
            <button
              type="button"
              onClick={() => setRecorderOpen(true)}
              disabled={uploading}
              className="mt-3 rounded border border-gold px-3 py-1.5 text-xs uppercase tracking-widest text-gold hover:bg-gold hover:text-black disabled:opacity-40"
            >
              Record memo
            </button>
          )}

          {recorderOpen && (
            <div className="mt-3 space-y-3 rounded border border-border p-4 text-center">
              {take ? (
                <>
                  <AudioPlayer
                    key={take.url}
                    src={take.url}
                    label="your recording"
                    seconds={take.seconds}
                  />
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={useRecording}
                      disabled={uploading}
                      className="cta disabled:opacity-50"
                    >
                      {uploading ? "Adding…" : "Use this recording"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTake(null)}
                      disabled={uploading}
                      className="text-sm text-muted hover:text-gold"
                    >
                      Record again
                    </button>
                  </div>
                </>
              ) : (
                <VoiceRecorder onDone={setTake} />
              )}
              <button
                type="button"
                onClick={closeRecorder}
                disabled={uploading}
                className="text-xs uppercase tracking-widest text-muted hover:text-gold"
              >
                Cancel recording
              </button>
            </div>
          )}

          {audioUrl && !recorderOpen && (
            <div className="mt-3">
              <AudioPlayer key={audioUrl} src={audioUrl} label="post audio" />
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-widest text-gold">
            Video Link (YouTube / Vimeo, optional)
          </label>
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            className="w-full rounded border border-border bg-panel-2 px-3 py-1.5 text-xs text-fg outline-none focus:border-gold"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-gold">
          Content
        </label>
        <div className="mb-2 flex flex-wrap gap-1.5">
          <ToolbarButton onClick={() => exec("bold")} label="Bold">
            <span className="font-bold">B</span>
          </ToolbarButton>
          <ToolbarButton onClick={() => exec("italic")} label="Italic">
            <span className="italic">I</span>
          </ToolbarButton>
          <ToolbarButton onClick={() => exec("underline")} label="Underline">
            <span className="underline">U</span>
          </ToolbarButton>
          <ToolbarButton
            onClick={() => exec("insertUnorderedList")}
            label="Bulleted list"
          >
            • List
          </ToolbarButton>
          <ToolbarButton onClick={handleInsertLink} label="Insert link">
            Link
          </ToolbarButton>
        </div>
        <div
          ref={contentRef}
          contentEditable
          onInput={syncContent}
          onBlur={syncContent}
          data-placeholder="Write your post…"
          suppressContentEditableWarning
          className="prose-panchos min-h-[280px] w-full rounded border border-border bg-panel-2 px-3 py-2 text-sm text-fg outline-none focus:border-gold"
        />
      </div>

      <div className="flex items-center gap-2">
        <input
          id="is_published"
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-4 w-4 accent-[var(--color-gold)]"
        />
        <label htmlFor="is_published" className="text-sm text-fg">
          Published (visible to the public)
        </label>
      </div>

      {notice && (
        <p className="rounded border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-gold">
          {notice}
        </p>
      )}

      {error && (
        <p className="rounded border border-red-500/40 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || uploading}
          className="rounded border border-gold bg-gold/10 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-black disabled:opacity-50"
        >
          {saving ? "Saving…" : isEditing ? "Save Changes" : "Create Post"}
        </button>
        <Link
          href="/admin"
          className="rounded border border-border px-6 py-2 text-sm font-semibold uppercase tracking-widest text-muted transition-colors hover:border-gold hover:text-gold"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
