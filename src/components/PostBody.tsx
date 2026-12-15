"use client";

import { useEffect, useState } from "react";
import type { Segment } from "@/lib/layoutPost";

type Props = {
  images: string[];
  alt: string;
  segments: Segment[];
  /** Video and audio, shown between the lead picture and the text. */
  children?: React.ReactNode;
};

const ARROW =
  "absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-bg/80 text-fg hover:border-gold hover:text-gold";

export function PostBody({ images, alt, segments, children }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const count = images.length;

  useEffect(() => {
    if (open === null) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") setOpen((i) => (i! - 1 + count) % count);
      if (e.key === "ArrowRight") setOpen((i) => (i! + 1) % count);
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, count]);

  function picture(index: number, lead = false) {
    return (
      <button
        key={index}
        type="button"
        onClick={() => setOpen(index)}
        aria-label={`Open image ${index + 1} of ${count} full size`}
        className="post-pic"
      >
        {/* Plain img: pasted image links aren't allowed through next/image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[index]}
          alt={`${alt} — image ${index + 1} of ${count}`}
          loading={lead ? "eager" : "lazy"}
        />
      </button>
    );
  }

  return (
    <>
      {count > 0 && <div className="post-pics">{picture(0, true)}</div>}
      {children}

      {segments.map((segment, i) =>
        segment.type === "images" ? (
          <div key={i} className="post-pics">
            {segment.indexes.map((index) => picture(index))}
          </div>
        ) : (
          <div
            key={i}
            className="prose-panchos article-body"
            dangerouslySetInnerHTML={{ __html: segment.html }}
          />
        ),
      )}

      {open !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-10"
        >
          <button
            type="button"
            onClick={() => setOpen(null)}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-bg/80 text-lg text-fg hover:border-gold hover:text-gold"
          >
            ×
          </button>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={images[open]}
            alt={`${alt} — image ${open + 1} of ${count}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full cursor-default object-contain"
          />

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((open - 1 + count) % count);
                }}
                aria-label="Previous image"
                className={`${ARROW} left-2 sm:left-6`}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((open + 1) % count);
                }}
                aria-label="Next image"
                className={`${ARROW} right-2 sm:right-6`}
              >
                ›
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
