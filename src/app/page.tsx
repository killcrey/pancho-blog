import Image from "next/image";
import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";
import { SiteHeader } from "@/components/SiteHeader";
import { PostRow } from "@/components/PostRow";
import { SubscribeForm } from "@/components/SubscribeForm";
import { excerpt } from "@/lib/excerpt";
import { formatDate } from "@/lib/date";
import type { Post } from "@/lib/types";

export const revalidate = 60;

async function getPublishedPosts(): Promise<Post[]> {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("posts")
    .select("*")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  return (data ?? []).map((post) => ({ ...post, images: post.images ?? [] }));
}

export default async function Home() {
  const posts = await getPublishedPosts();
  // The large slot needs a photo; memos stay in the list.
  const featured = posts.find((post) => post.images.length > 0);
  const rest = posts.filter((post) => post !== featured);

  return (
    <div className="sheet">
      <SiteHeader />

      <main>
        {featured && (
          <Link href={`/posts/${featured.slug}`} className="feature">
            <div className="shot">
              <Image
                src={featured.images[0]}
                alt=""
                fill
                priority
                className="object-cover"
                sizes="(max-width: 760px) 100vw, 580px"
              />
            </div>
            <div className="feature-text">
              <h1>{featured.title}</h1>
              <p className="dek">{excerpt(featured.content)}</p>
              <div className="meta">
                <time dateTime={featured.created_at}>
                  {formatDate(featured.created_at)}
                </time>
                {featured.author && <span>{featured.author}</span>}
              </div>
            </div>
          </Link>
        )}

        <div className="cols">
          <section>
            {posts.length === 0 && (
              <p className="py-24 text-center text-muted">
                No transmissions yet. Check back soon.
              </p>
            )}
            {rest.map((post) => (
              <PostRow key={post.id} post={post} />
            ))}
          </section>
          <aside className="rail" id="subscribe">
            <Image src="/panchosspacelogo.png" alt="" width={56} height={56} />
            <h3>Mission Log</h3>
            <p>
              Dispatches from KILLcRey and Gene Flo. Underground Chicano hip-hop
              from San Diego, Sector 619.
            </p>
            <SubscribeForm />
          </aside>
        </div>
      </main>
    </div>
  );
}
