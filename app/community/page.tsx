import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { ForumUnavailable, When } from "@/components/ForumParts";
import { forum } from "@/lib/forum-server";
import { pageMetadata } from "@/lib/seo";
import "@/components/forum.css";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({
  title: "Community",
  description: "Read the Airplane Games community: Aircraft Identification, Aviation Photography, Game Feedback & Help, and Announcements.",
  path: "/community",
});

/** The forum's categories, in the order and with the names staff set (WB-COM-01). */
export default async function CommunityPage() {
  const result = await forum.categories();
  return (
    <PublicShell>
      <main id="main">
        <header className="wrap page-intro forum-intro">
          <span className="eyebrow">Community</span>
          <h1>Community</h1>
          {result.state === "ok" && !result.data.participationOpen && <p>Comments open soon. You can read every topic now.</p>}
        </header>
        <div className="wrap prose forum">
          {result.state !== "ok" ? (
            <ForumUnavailable />
          ) : result.data.categories.length === 0 ? (
            <p>The community opens soon.</p>
          ) : (
            <ul className="forum-list" aria-label="Categories">
              {result.data.categories.map((category) => (
                <li key={category.id} className="forum-row">
                  <h2>
                    <Link href={`/community/${category.slug}`}>{category.name}</Link>
                  </h2>
                  <p>
                    {category.topicCount} {category.topicCount === 1 ? "topic" : "topics"}
                    {category.lastActivityAt && (
                      <>
                        {" · "}Latest activity <When at={category.lastActivityAt} />
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
