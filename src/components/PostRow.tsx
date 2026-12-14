import Image from "next/image";
import Link from "next/link";
import { AudioPlayer } from "@/components/AudioPlayer";
import { ShareButton } from "@/components/ShareButton";
import { excerpt } from "@/lib/excerpt";
import { formatDate } from "@/lib/date";
import type { Post } from "@/lib/types";

export function PostRow({ post }: { post: Post }) {
  const href = `/posts/${post.slug}`;
  const image = post.images[0];
  const memo = !image && Boolean(post.audio_url);
  const summary = excerpt(post.content);

  return (
    <article className={image ? "row" : "row row-wide"}>
      <div className="row-text">
        <h2>
          <Link href={href}>{post.title}</Link>
        </h2>
        {summary && <p className="dek clamp">{summary}</p>}
        {memo && <AudioPlayer src={post.audio_url!} label={post.title} />}
        <div className="meta">
          <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
          {post.author && <span>{post.author}</span>}
          <span className="meta-share">
            <ShareButton
              slug={post.slug}
              title={post.title}
              imageUrl={image ?? null}
              createdAt={post.created_at}
              author={post.author}
              variant="icon"
            />
          </span>
        </div>
      </div>
      {image && (
        <Link href={href} className="shot row-shot" tabIndex={-1} aria-hidden="true">
          <Image
            src={image}
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 760px) 92px, 190px"
          />
          {post.video_url && <span className="badge">Video</span>}
        </Link>
      )}
    </article>
  );
}
