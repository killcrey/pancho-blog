import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";
import { SiteHeader } from "@/components/SiteHeader";
import { ImageCarousel } from "@/components/ImageCarousel";
import { ShareButton } from "@/components/ShareButton";
import { AudioPlayer } from "@/components/AudioPlayer";
import { PostRow } from "@/components/PostRow";
import { SubscribeForm } from "@/components/SubscribeForm";
import { excerpt } from "@/lib/excerpt";
import { formatDate } from "@/lib/date";
import { getVideoEmbedUrl } from "@/lib/embed";
import { sanitizePostContent } from "@/lib/sanitize";
import type { Post } from "@/lib/types";

export const revalidate = 60;

export async function generateStaticParams() {
  const { data } = await createPublicClient()
    .from("posts")
    .select("slug")
    .eq("is_published", true);

  return (data ?? []).map((post) => ({ slug: post.slug }));
}

type Props = {
  params: Promise<{ slug: string }>;
};

async function getPost(slug: string): Promise<Post | null> {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .single();

  return data ? { ...data, images: data.images ?? [], author: data.author ?? null } : null;
}

async function getRecentPosts(exceptId: string): Promise<Post[]> {
  const { data } = await createPublicClient()
    .from("posts")
    .select("*")
    .eq("is_published", true)
    .neq("id", exceptId)
    .order("created_at", { ascending: false })
    .limit(3);

  return (data ?? []).map((post) => ({ ...post, images: post.images ?? [] }));
}

export async function generateMetadata({
  params,
}: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    return { title: "Transmission Not Found" };
  }

  const description = post.content
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 160)
    .trim() || "Voice memo from The Invisible Panchos.";

  return {
    title: post.title,
    description,
    alternates: {
      canonical: `/posts/${post.slug}`,
    },
    openGraph: {
      title: post.title,
      description,
      type: "article",
      publishedTime: post.created_at,
      images: [{ url: post.images[0] || "/panchosspacelogo.png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: [post.images[0] || "/panchosspacelogo.png"],
    },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    notFound();
  }

  const related = await getRecentPosts(post.id);
  // No standfirst when it would only repeat a very short body.
  const first = excerpt(post.content);
  const summary =
    first.length < 90 && first === excerpt(post.content, 100000) ? "" : first;
  const videoEmbedUrl = post.video_url ? getVideoEmbedUrl(post.video_url) : null;

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://blog.theinvisiblepanchos.com";

  const postJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.created_at,
    image: post.images[0] || `${siteUrl}/panchosspacelogo.png`,
    description: post.content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300),
    mainEntityOfPage: `${siteUrl}/posts/${post.slug}`,
    author: {
      "@type": "Person",
      name: post.author || "The Invisible Panchos",
    },
    publisher: {
      "@type": "MusicGroup",
      name: "The Invisible Panchos",
      url: "https://theinvisiblepanchos.com",
    },
  };

  return (
    <div className="sheet">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(postJsonLd) }}
      />
      <SiteHeader />

      <main>
        <article className="post">
          <h1>{post.title}</h1>
          {summary && <p className="dek">{summary}</p>}

          <div className="byline">
            <span className="avatar" aria-hidden="true">
              {(post.author || "P").charAt(0).toUpperCase()}
            </span>
            <span>
              {post.author || "The Invisible Panchos"}
              <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
            </span>
          </div>
          <div className="tools">
            <ShareButton
              slug={post.slug}
              title={post.title}
              imageUrl={post.images[0] ?? null}
              createdAt={post.created_at}
              author={post.author}
            />
          </div>

          <div className="mb-7 space-y-4 empty:hidden">
            {post.images.length > 0 && (
              <ImageCarousel images={post.images} alt={post.title} />
            )}

            {videoEmbedUrl && (
              <div className="media-video-wrap">
                <iframe
                  src={videoEmbedUrl}
                  title={post.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            )}

            {post.audio_url && (
              <AudioPlayer src={post.audio_url} label={post.title} />
            )}
          </div>

          <div
            className="prose-panchos article-body"
            dangerouslySetInnerHTML={{
              __html: sanitizePostContent(post.content),
            }}
          />

          <div className="sub-box" id="subscribe">
            <p>Get the next dispatch in your inbox.</p>
            <SubscribeForm />
          </div>

          {related.map((other) => (
            <PostRow key={other.id} post={other} />
          ))}

          <p className="mt-8 text-center">
            <Link href="/" className="more">
              All dispatches
            </Link>
          </p>
        </article>
      </main>
    </div>
  );
}
