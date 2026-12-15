import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { ForumUnavailable, When } from "@/components/ForumParts";
import { isCursor, isSlug } from "@/lib/forum";
import { forum } from "@/lib/forum-server";
import { pageMetadata } from "@/lib/seo";
import "@/components/forum.css";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ category: string }>; searchParams: Promise<{ after?: string | string[] }> };

async function load(slug: string) {
  if (!isSlug(slug)) notFound();
  const list = await forum.categories();
  const category = list.state === "ok" ? list.data.categories.find((c) => c.slug === slug) : undefined;
  if (list.state === "ok" && !category) notFound();
  return category;
}

export async function generateMetadata({ params }: Props) {
  const category = await load((await params).category);
  const name = category?.name ?? "Community";
  return pageMetadata({ title: `${name} · Community`, description: `Topics in ${name} on the Airplane Games community.`, path: category && `/community/${category.slug}` });
}

/** One category's topics, newest activity first, with keyset paging (B-7). */
export default async function CategoryPage({ params, searchParams }: Props) {
  const slug = (await params).category;
  const category = await load(slug);
  const after = (await searchParams).after;
  const cursor = isCursor(after) ? after : undefined;
  const result = await forum.topics(slug, cursor);
  if (result.state === "not_found") notFound();
  return (
    <PublicShell>
      <main id="main">
        <header className="wrap page-intro forum-intro">
          <nav aria-label="Breadcrumb" className="eyebrow">
            <Link href="/community">Community</Link>
          </nav>
          <h1>{category?.name ?? "Community"}</h1>
        </header>
        <div className="wrap prose forum">
          {result.state !== "ok" ? (
            <ForumUnavailable />
          ) : result.data.topics.length === 0 ? (
            <p>{cursor ? "No more topics." : "No topics here yet."}</p>
          ) : (
            <ul className="forum-list" aria-label="Topics">
              {result.data.topics.map((topic) => (
                <li key={topic.id} className="forum-row">
                  <h2>
                    <Link href={`/community/${slug}/${topic.slug}`}>{topic.title}</Link>
                  </h2>
                  <p>
                    {topic.locked && <span className="forum-tag">Locked</span>}
                    {topic.commentCount} {topic.commentCount === 1 ? "comment" : "comments"}
                    {" · "}Latest activity <When at={topic.lastActivityAt} />
                  </p>
                </li>
              ))}
            </ul>
          )}
          {(cursor || (result.state === "ok" && result.data.nextCursor)) && (
            <nav aria-label="More topics" className="forum-paging">
              {cursor && <Link href={`/community/${slug}`}>Newest topics</Link>}
              {result.state === "ok" && result.data.nextCursor && (
                <Link href={`/community/${slug}?after=${result.data.nextCursor}`}>Older topics</Link>
              )}
            </nav>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
